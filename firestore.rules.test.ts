import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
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
} from './src/lib/ledger.ts';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const blueprintPath = path.resolve(process.cwd(), 'firebase-blueprint.json');
const rulesContent = fs.readFileSync(rulesPath, 'utf8');
const blueprint = JSON.parse(fs.readFileSync(blueprintPath, 'utf8')) as {
  firestore: Record<string, unknown>;
  entities: Record<string, { required: string[] }>;
};

describe('Auditoria de Segurança Firestore Rules & Blueprint (Multiusuário + Master)', () => {
  it('contém trava global deny-all no início e rules_version = 2', () => {
    assert.match(rulesContent, /rules_version\s*=\s*'2'/);
    assert.match(rulesContent, /match\s+\/\{document=\*\*\}\s*\{\s*allow read, write:\s*if false;\s*\}/);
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
    assert.ok(Object.keys(blueprint.firestore).length >= 19);
    for (const matcher of requiredMatchers) {
      assert.ok(rulesContent.includes(matcher), `Matcher ausente em firestore.rules: ${matcher}`);
    }
  });

  it('configura usuário Master leandrocarvalhojulio@gmail.com exigindo email_verified == true', () => {
    assert.match(rulesContent, /request\.auth != null && request\.auth\.token\.email_verified == true/);
    assert.match(rulesContent, /function isMaster\(\)/);
    assert.match(rulesContent, /authEmailLower\(\) == 'leandrocarvalhojulio@gmail\.com'/);
  });

  it('restringe escrita em dados da empresa a admin/operator, bloqueia viewers e restringe criação de empresa ao Master', () => {
    assert.match(rulesContent, /function canWriteWorkspace\(workspaceId\)/);
    assert.match(rulesContent, /\.data\.role in \['admin', 'operator'\]/);
    assert.match(rulesContent, /isWorkspaceMember\(workspaceId\)/);
    assert.match(rulesContent, /memberUid != workspaceId/);
    assert.match(rulesContent, /allow create: if isSignedIn\(\) &&\s+isMaster\(\)/);
    assert.match(rulesContent, /allow delete: if isValidId\(workspaceId\) && isMaster\(\)/);
  });

  it('valida convites por e-mail verificado e impede auto-promoção de papel ao aceitar convite', () => {
    assert.match(rulesContent, /invitedEmail == authEmailLower\(\)/);
    assert.match(rulesContent, /\.data\.role == incoming\(\)\.role/);
    assert.match(rulesContent, /\.data\.status == 'pending'/);
    assert.match(rulesContent, /existsAfter\(/);
  });

  it('bloqueia campos fantasma (hasOnly), ID poisoning, timestamps falsos e estados terminais', () => {
    assert.match(rulesContent, /isValidId\(/);
    assert.match(rulesContent, /incoming\(\)\.createdAt == request\.time/);
    assert.match(rulesContent, /incoming\(\)\.updatedAt == request\.time/);
    assert.match(rulesContent, /existing\(\)\.status != 'cancelled'/);
    assert.match(rulesContent, /affectedKeys\(\)\.hasOnly\(/);
    assert.match(rulesContent, /'customerId', 'customerNameSnapshot', 'saleDate', 'dueDate', 'discountCents', 'totalCents', 'itemCount', 'notes', 'updatedAt', 'costTotalCents'/);
    assert.match(rulesContent, /'costPriceCents', 'recipeYield'/);
    assert.match(rulesContent, /'recipeNotes', 'recipeCompleted'/);
    assert.match(rulesContent, /'isKit', 'kitPricingMode'/);
    assert.match(rulesContent, /'showInSales'/);
    assert.match(rulesContent, /\['showInSales', 'updatedAt'\]/);
    assert.match(rulesContent, /function isValidCustomUnit\(/);
    assert.match(rulesContent, /function isValidProductCategory\(/);
    assert.match(rulesContent, /function isValidWorkspacePaymentMethod\(/);
    assert.match(rulesContent, /function isValidPlatformAdmin\(/);
    assert.match(rulesContent, /function isValidPaymentMethodCode\(/);
    assert.match(rulesContent, /'unitPriceCents', 'costPriceCents', 'updatedAt'/);
    assert.match(rulesContent, /'name', 'pixKey', 'updatedAt'/);
    assert.match(rulesContent, /getAfter\(/);
  });

  it('validadores do cliente bloqueiam payloads maliciosos e suportam Grama, R$0, unidades customizadas e kits sem ciclo', () => {
    assert.equal(
      validateProductInput({
        name: 'Item',
        sku: '1',
        category: 'Geral',
        unit: 'un',
        unitPriceCents: -50,
        active: true,
      }).valid,
      false
    );

    assert.equal(
      validateProductInput({
        name: 'Temperinho',
        sku: 'TMP-01',
        category: 'Geral',
        unit: 'g',
        unitPriceCents: 0,
        active: true,
        showInSales: false,
      }).valid,
      true
    );

    assert.equal(validateCustomUnitInput({ code: 'bdj', label: 'Bandeja' }, []).valid, true);
    assert.equal(validateCustomUnitInput({ code: 'g', label: 'Grama' }, []).valid, true);
    assert.equal(
      validateCustomUnitInput(
        { code: 'g', label: 'Grama' },
        [{ id: 'u_g', ownerId: 'o1', code: 'g', label: 'Grama', createdAtMs: 1, updatedAtMs: 1 }]
      ).valid,
      false
    );
    assert.equal(validateCustomUnitInput({ code: '  ', label: '' }, []).valid, false);

    const oversizedItems = Array.from({ length: BLUEPRINT_LIMITS.SALE_MAX_ITEMS + 1 }, (_, i) => ({
      productId: `p_${i}`,
      productNameSnapshot: 'Item',
      unitSnapshot: 'un',
      quantity: 1,
      unitPriceCents: 100,
    }));
    assert.equal(
      validateSaleInput({
        customerId: 'cust_1',
        saleDate: '2026-05-01',
        dueDate: '2026-05-10',
        notes: '',
        items: oversizedItems,
      }).valid,
      false
    );

    assert.equal(
      validatePaymentInput({
        customerId: '../admin',
        amountCents: 500,
        paymentDate: '2026-05-01',
        method: 'pix',
        notes: '',
      }).valid,
      false
    );

    assert.equal(
      validateCustomerInput({
        name: '',
        phone: '',
        document: '',
        address: '',
        notes: '',
        creditLimitCents: -100,
      }).valid,
      false
    );

    assert.equal(validateInviteEmail('invalido').valid, false);

    assert.equal(
      validateIngredientInput({
        name: 'Farinha',
        unit: 'kg',
        packageQuantity: 0,
        packagePriceCents: 600,
        notes: '',
      }).valid,
      false
    );

    const ingMap = new Map([
      [
        'ing_1',
        {
          id: 'ing_1',
          ownerId: 'u1',
          name: 'Farinha',
          unit: 'kg' as const,
          packageQuantity: 1,
          packagePriceCents: 600,
          notes: '',
          createdAtMs: 1,
          updatedAtMs: 1,
        },
      ],
    ]);
    assert.equal(
      validateRecipeLines([{ ingredientId: 'ing_1', quantity: 200, unit: 'ml' }], ingMap, 1).valid,
      false
    );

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
    assert.equal(
      validateKitLines(
        [{ componentProductId: 'kit_b', quantity: 1 }],
        prodMap,
        'kit_a',
        [{ kitProductId: 'kit_b', componentProductId: 'kit_a' }]
      ).valid,
      false
    );
  });
});
