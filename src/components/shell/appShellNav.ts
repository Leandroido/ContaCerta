import type React from 'react';
import {
  FileSpreadsheet,
  LayoutDashboard,
  Package,
  Receipt,
  Settings,
  UserPlus,
  Users,
} from 'lucide-react';

/** Seções principais navegáveis no painel do ContaCerta. */
export type AppSection = 'overview' | 'sales' | 'products' | 'customers' | 'report' | 'team' | 'settings';

/** Itens da navegação principal (menu lateral desktop e drawer móvel). */
export const NAV_ITEMS: ReadonlyArray<{
  id: AppSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'overview', label: 'Visão Geral', icon: LayoutDashboard },
  { id: 'sales', label: 'Vendas', icon: Receipt },
  { id: 'products', label: 'Produtos', icon: Package },
  { id: 'customers', label: 'Clientes', icon: Users },
  { id: 'report', label: 'Relatório Devedor', icon: FileSpreadsheet },
  { id: 'team', label: 'Equipe e Acesso', icon: UserPlus },
  { id: 'settings', label: 'Configurações', icon: Settings },
];

/** Abas rápidas fixas na barra inferior para uso móvel. */
export const MOBILE_BOTTOM_TABS: ReadonlyArray<{
  id: AppSection;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'overview', shortLabel: 'Início', icon: LayoutDashboard },
  { id: 'sales', shortLabel: 'Vendas', icon: Receipt },
  { id: 'products', shortLabel: 'Produtos', icon: Package },
  { id: 'customers', shortLabel: 'Clientes', icon: Users },
];

/** Rótulo completo exibido no cabeçalho em telas médias e grandes. */
export const SECTION_BREADCRUMB: Record<AppSection, string> = {
  overview: 'Visão Geral',
  sales: 'Vendas e Contas a Receber',
  products: 'Cadastro de Produtos',
  customers: 'Cadastro de Clientes',
  report: 'Relatório de Saldo Devedor Individual',
  team: 'Equipe e Acesso Compartilhado',
  settings: 'Configurações da Empresa e Sistema',
};

/** Rótulo curto exibido no cabeçalho em telas móveis. */
export const SECTION_SHORT_TITLE: Record<AppSection, string> = {
  overview: 'Visão Geral',
  sales: 'Vendas',
  products: 'Produtos',
  customers: 'Clientes',
  report: 'Relatório Devedor',
  team: 'Equipe e Acesso',
  settings: 'Configurações',
};
