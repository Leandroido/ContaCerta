import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  BLUEPRINT_LIMITS,
  validateCustomerInput,
  validateCustomUnitInput,
  validateIngredientInput,
  validateInviteEmail,
  validateKitLines,
  validatePaymentInput,
  validateProductInput,
  validateRecipeLines,
  validateSaleInput,
} from '@/src/utils/ledger';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const blueprintPath = path.resolve(process.cwd(), 'firebase-blueprint.json');
const rulesContent = fs.readFileSync(rulesPath, 'utf8');
const blueprint = JSON.parse(fs.readFileSync(blueprintPath, 'utf8')) as {
  firestore: Record<string, unknown>;
};

describe('Auditoria de Segurança Firestore Rules & Blueprint (Multiusuário + Master)', () => {
  it('contém trava global deny-all no início e rules_version = 2', () => {
    expect(rulesContent).toMatch(/rules_version\s*=\s*'2'/);
    expect(rulesContent).toMatch(/match\s+\/\{document=\*\*\}\s*\{\s*allow read, write:\s*if false;\s*\}/);
  });

  it('cobre todas as coleções e subcoleções declaradas em firebase-blueprint.json', () => {
    const requiredMatchers = [
      'match /workspaces/{workspaceId}',
      'match /branding/{brandingId}',
      'match /members/{memberUid}',
      'match /categories/{categoryId}',
      'match /customUnits/{unitId}',
      'match /paymentMethods/{methodId}',
      'match /products/{productId}',
      'match /ingredients/{ingredientId}',
      'match /ingredientPriceHistory/{entryId}',
      'match /recipeItems/{recipeItemId}',
      'match /kitItems/{kitItemId}',
      'match /customers/{customerId}',
      'match /sales/{saleId}',
      'match /saleItems/{itemId}',
      'match /payments/{paymentId}',
      'match /errorLogs/{logId}',
      'match /platformAdmins/{adminId}',
      'match /workspaceInvites/{inviteId}',
      'match /users/{userId}/memberships/{workspaceId}',
    ];
    expect(Object.keys(blueprint.firestore).length).toBeGreaterThanOrEqual(19);
    for (const matcher of requiredMatchers) {
      expect(rulesContent).toContain(matcher);
    }
  });

  it('configura usuário Master e restringe escrita em dados da empresa a admin/operator', () => {
    expect(rulesContent).toMatch(/request\.auth != null && request\.auth\.token\.email_verified == true/);
    expect(rulesContent).toMatch(/function isMaster\(\)/);
    expect(rulesContent).toMatch(/function isBaseMaster\(\)/);
    expect(rulesContent).toMatch(/isPlatformAdminDoc\(\)/);
    expect(rulesContent).toMatch(/authEmailLower\(\) == 'leandrocarvalhojulio@gmail\.com'/);
    expect(rulesContent).toMatch(/function canWriteWorkspace\(workspaceId\)/);
    expect(rulesContent).toMatch(/\.data\.role in \['admin', 'operator'\]/);
    expect(rulesContent).toMatch(/allow create: if isSignedIn\(\) &&\s+isMaster\(\)/);
    expect(rulesContent).toMatch(/allow delete: if isValidId\(workspaceId\) && isMaster\(\)/);
  });

  it('valida convites por e-mail verificado, timestamps e affectedKeys().hasOnly', () => {
    expect(rulesContent).toMatch(/invitedEmail == authEmailLower\(\)/);
    expect(rulesContent).toMatch(/\.data\.role == incoming\(\)\.role/);
    expect(rulesContent).toMatch(/\.data\.status == 'pending'/);
    expect(rulesContent).toMatch(/incoming\(\)\.createdAt == request\.time/);
    expect(rulesContent).toMatch(/incoming\(\)\.updatedAt == request\.time/);
    expect(rulesContent).toMatch(/existing\(\)\.status != 'cancelled'/);
    expect(rulesContent).toMatch(/affectedKeys\(\)\.hasOnly\(/);
    expect(rulesContent).toMatch(/'conversionQuantity', 'conversionBaseUnit'/);
  });

  it('impõe travas endurecidas contra workspaces fantasmas, reutilização de convites e escalação', () => {
    expect(rulesContent).toMatch(/exists\(\/databases\/\$\(database\)\/documents\/workspaces\/\$\(workspaceId\)\)/);
    expect(rulesContent).not.toMatch(/workspaceId == request\.auth\.uid/);
    expect(rulesContent).toMatch(/getAfter\(\/databases\/\$\(database\)\/documents\/workspaceInvites\/\$\(incoming\(\)\.inviteId\)\)\.data\.status == 'accepted'/);
    expect(rulesContent).toMatch(/getAfter\(memberPath\(workspaceId, userId\)\)\.data\.role == incoming\(\)\.role/);
    expect(rulesContent).not.toMatch(/svg\\?\+xml/);
    expect(rulesContent).toMatch(/data\.dueDate >= data\.saleDate/);
    expect(rulesContent).toMatch(/incoming\(\)\.status == 'open'/);
    expect(rulesContent).toMatch(/incoming\(\)\.userEmail\.lower\(\) == authEmailLower\(\)/);
    expect(rulesContent).toMatch(/adminId == incoming\(\)\.email\.replace/);
    expect(rulesContent).not.toMatch(/match \/products\/\{productId\}\s*\{\s*allow get: if isValidId\(productId\) && isOwner/);
  });

  it('validadores do cliente bloqueiam payloads inválidos e respeitam limites do blueprint', () => {
    expect(
      validateProductInput({
        name: 'Item',
        sku: '1',
        category: 'Geral',
        unit: 'un',
        unitPriceCents: -50,
        active: true,
      }).valid
    ).toBe(false);

    expect(
      validateCustomUnitInput(
        { code: 'g', label: 'Grama' },
        [{ id: 'u_g', ownerId: 'o1', code: 'g', label: 'Grama', createdAtMs: 1, updatedAtMs: 1 }]
      ).valid
    ).toBe(false);

    const oversizedItems = Array.from({ length: BLUEPRINT_LIMITS.SALE_MAX_ITEMS + 1 }, (_, i) => ({
      productId: `p_${i}`,
      productNameSnapshot: 'Item',
      unitSnapshot: 'un',
      quantity: 1,
      unitPriceCents: 100,
    }));
    expect(
      validateSaleInput({
        customerId: 'cust_1',
        saleDate: '2026-05-01',
        dueDate: '2026-05-10',
        notes: '',
        items: oversizedItems,
      }).valid
    ).toBe(false);

    expect(
      validatePaymentInput({
        customerId: '../admin',
        amountCents: 500,
        paymentDate: '2026-05-01',
        method: 'pix',
        notes: '',
      }).valid
    ).toBe(false);

    expect(
      validateCustomerInput({
        name: '',
        phone: '',
        document: '',
        address: '',
        notes: '',
        creditLimitCents: -100,
      }).valid
    ).toBe(false);

    expect(validateInviteEmail('invalido').valid).toBe(false);
    expect(
      validateIngredientInput({
        name: 'Farinha',
        unit: 'kg',
        packageQuantity: 0,
        packagePriceCents: 600,
        notes: '',
      }).valid
    ).toBe(false);

    const ingMap = new Map([
      [
        'ing_1',
        {
          id: 'ing_1',
          ownerId: 'u1',
          name: 'Farinha',
          unit: 'kg',
          packageQuantity: 1,
          packagePriceCents: 600,
          notes: '',
          createdAtMs: 1,
          updatedAtMs: 1,
        },
      ],
    ]);
    expect(validateRecipeLines([{ ingredientId: 'ing_1', quantity: 200, unit: 'ml' }], ingMap, 1).valid).toBe(false);

    const prodMap = new Map([
      [
        'kit_a',
        {
          id: 'kit_a',
          ownerId: 'u1',
          name: 'Kit A',
          sku: 'KA',
          category: 'Kits',
          unit: 'kit',
          unitPriceCents: 5000,
          isKit: true,
          kitPricingMode: 'sum' as const,
          active: true,
          createdAtMs: 1,
          updatedAtMs: 1,
        },
      ],
      [
        'kit_b',
        {
          id: 'kit_b',
          ownerId: 'u1',
          name: 'Kit B',
          sku: 'KB',
          category: 'Kits',
          unit: 'kit',
          unitPriceCents: 3000,
          isKit: true,
          kitPricingMode: 'sum' as const,
          active: true,
          createdAtMs: 1,
          updatedAtMs: 1,
        },
      ],
    ]);
    expect(
      validateKitLines(
        [{ componentProductId: 'kit_b', quantity: 1 }],
        prodMap,
        'kit_a',
        [{ kitProductId: 'kit_b', componentProductId: 'kit_a' }]
      ).valid
    ).toBe(false);
  });
});
