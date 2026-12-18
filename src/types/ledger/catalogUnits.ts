/**
 * Contratos de unidades de medida, categorias de produto e formas de pagamento.
 */

/** Unidades padrão de venda de produtos (permite extensão com códigos personalizados). */
export type ProductUnit = 'un' | 'kg' | 'g' | 'cx' | 'lt' | 'pct' | 'm' | 'par' | (string & {});

/** Unidades de medida aceitas em ingredientes e receitas (inclui mililitros). */
export type MeasureUnit = ProductUnit | 'ml';

/** Opção exibida em seletores de unidade na interface. */
export interface UnitOption {
  value: string;
  label: string;
}

/** Unidade personalizada cadastrada pela empresa, com suporte opcional a fator de conversão. */
export interface CustomUnit {
  id: string;
  ownerId: string;
  code: string;
  label: string;
  /** Quantidade equivalente na unidade base (ex.: 12 quando 1 cx = 12 un). */
  conversionQuantity?: number;
  /** Sigla da unidade de destino da conversão (ex.: "un", "g", "ml"). */
  conversionBaseUnit?: MeasureUnit;
  createdAtMs: number;
  updatedAtMs: number;
}

/** Dados de entrada para criação ou edição de uma unidade personalizada. */
export interface CustomUnitInput {
  code: string;
  label?: string;
  /** Quantidade equivalente na unidade base (opcional). */
  conversionQuantity?: number;
  /** Sigla da unidade base de conversão (opcional). */
  conversionBaseUnit?: MeasureUnit;
}

/** Categoria de produto configurável no banco de dados da empresa. */
export interface ProductCategory {
  id: string;
  ownerId: string;
  name: string;
  createdAtMs: number;
  updatedAtMs: number;
}

/** Dados de entrada para criação ou renomeação de categoria de produto. */
export interface ProductCategoryInput {
  name: string;
}

/** Formas de pagamento padrão (permite extensão dinâmica com códigos armazenados no banco). */
export type PaymentMethod = 'dinheiro' | 'pix' | 'cartao' | 'transferencia' | 'outro' | (string & {});

/** Forma de pagamento configurável armazenada no banco de dados da empresa. */
export interface WorkspacePaymentMethod {
  id: string;
  ownerId: string;
  code: string;
  label: string;
  active: boolean;
  createdAtMs: number;
  updatedAtMs: number;
}

/** Dados de entrada para criação ou edição de forma de pagamento. */
export interface WorkspacePaymentMethodInput {
  code: string;
  label: string;
  active?: boolean;
}
