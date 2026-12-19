/**
 * Modelos iniciais de produtos e clientes utilizados na carga de demonstração.
 */

/** Constrói os 3 payloads iniciais de produtos de exemplo para o Firestore. */
export function buildSampleProducts(ownerId: string, createdAt: unknown) {
  return [
    {
      ownerId,
      name: 'Café Torrado Especial 500g',
      sku: 'CAF-500',
      category: 'Mercearia',
      unit: 'pct',
      unitPriceCents: 2890,
      active: true,
      createdAt,
      updatedAt: createdAt,
    },
    {
      ownerId,
      name: 'Azeite Extra Virgem 500ml',
      sku: 'AZE-500',
      category: 'Mercearia',
      unit: 'un',
      unitPriceCents: 4450,
      active: true,
      createdAt,
      updatedAt: createdAt,
    },
    {
      ownerId,
      name: 'Queijo Minas Curado',
      sku: 'QUE-01',
      category: 'Frios',
      unit: 'kg',
      unitPriceCents: 6200,
      active: true,
      createdAt,
      updatedAt: createdAt,
    },
  ];
}

/** Constrói os 2 payloads iniciais de clientes de exemplo para o Firestore. */
export function buildSampleCustomers(ownerId: string, createdAt: unknown) {
  return [
    {
      ownerId,
      name: 'Mariana Oliveira Souza',
      phone: '(11) 98412-3309',
      document: '312.445.890-12',
      address: 'Rua das Acácias, 142 — Centro',
      notes: 'Acerto quinzenal via Pix.',
      creditLimitCents: 50000,
      createdAt,
      updatedAt: createdAt,
    },
    {
      ownerId,
      name: 'Carlos Eduardo Mendes',
      phone: '(11) 97220-1184',
      document: '489.110.223-45',
      address: 'Av. Brasil, 890 — Jardim América',
      notes: 'Cliente mensalista.',
      creditLimitCents: 30000,
      createdAt,
      updatedAt: createdAt,
    },
  ];
}
