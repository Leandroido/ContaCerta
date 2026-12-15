import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Database,
  Download,
  ImagePlus,
  Mail,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { buildWorkspaceCsvBackup, buildWorkspaceSlug, buildWorkspaceSqlBackup } from '@/src/lib/databaseBackup';
import {
  clearLocalErrorLogs,
  formatErrorLogReport,
  getAppBuildId,
  mergeErrorLogs,
  readLocalErrorLogs,
  subscribeLocalErrorLogs,
} from '@/src/lib/errorLog';
import {
  buildInviteEmailDraft,
  GmailAuthRequiredError,
  sendGmailInviteEmail,
} from '@/src/lib/gmail';
import {
  BLUEPRINT_LIMITS,
  canEditWorkspaceData,
  getTodayISODate,
  normalizePaymentMethodCode,
  WORKSPACE_ROLE_LABELS,
} from '@/src/lib/ledger';
import { triggerBlobDownload } from '@/src/lib/reportExport';
import { getCompanyInitials, resizeLogoFileToDataUrl } from '@/src/lib/workspaceLogo';
import type {
  AppErrorLogEntry,
  AppErrorSource,
  Customer,
  CustomUnit,
  CustomUnitInput,
  Ingredient,
  IngredientPriceHistoryEntry,
  KitItem,
  Payment,
  PlatformAdmin,
  PlatformAdminInput,
  Product,
  ProductCategory,
  ProductCategoryInput,
  RecipeItem,
  Sale,
  SaleItem,
  UserMembership,
  Workspace,
  WorkspaceInvite,
  WorkspaceMember,
  WorkspacePaymentMethod,
  WorkspacePaymentMethodInput,
  WorkspaceRole,
} from '@/src/types/ledger';

interface TeamAccessViewProps {
  currentUid: string;
  currentUserEmail?: string;
  isMaster: boolean;
  isBaseMaster?: boolean;
  platformAdmins?: PlatformAdmin[];
  onCreatePlatformAdmin?: (input: PlatformAdminInput) => Promise<void>;
  onUpdatePlatformAdmin?: (adminId: string, input: PlatformAdminInput) => Promise<void>;
  onDeletePlatformAdmin?: (adminId: string) => Promise<void>;
  hasGmailAccess: boolean;
  activeWorkspace: Workspace | null;
  workspaceLogo: string | null;
  logoSaving: boolean;
  onUpdateWorkspaceLogo: (dataUrl: string | null) => Promise<void>;
  activeRole: WorkspaceRole;
  memberships: UserMembership[];
  members: WorkspaceMember[];
  pendingInvites: WorkspaceInvite[];
  sentInvites: WorkspaceInvite[];
  products: Product[];
  categories?: ProductCategory[];
  customUnits?: CustomUnit[];
  paymentMethods?: WorkspacePaymentMethod[];
  ingredients?: Ingredient[];
  ingredientPriceHistory?: IngredientPriceHistoryEntry[];
  recipeItems?: RecipeItem[];
  kitItems?: KitItem[];
  customers: Customer[];
  sales: Sale[];
  saleItems: SaleItem[];
  payments: Payment[];
  syncingHistory: boolean;
  hasLargeHistory: boolean;
  onRefreshHistory: () => Promise<void>;
  onCreateCategory?: (input: ProductCategoryInput) => Promise<ProductCategory>;
  onUpdateCategory?: (categoryId: string, input: ProductCategoryInput) => Promise<void>;
  onDeleteCategory?: (categoryId: string) => Promise<void>;
  onCreateCustomUnit?: (input: CustomUnitInput) => Promise<CustomUnit>;
  onUpdateCustomUnit?: (unitId: string, input: CustomUnitInput) => Promise<void>;
  onDeleteCustomUnit?: (unitId: string) => Promise<void>;
  onCreatePaymentMethod?: (input: WorkspacePaymentMethodInput) => Promise<WorkspacePaymentMethod>;
  onUpdatePaymentMethod?: (methodId: string, input: WorkspacePaymentMethodInput) => Promise<void>;
  onDeletePaymentMethod?: (methodId: string) => Promise<void>;
  onInitializeDefaultCatalogs?: () => Promise<unknown>;
  onSelectWorkspace: (workspaceId: string) => void;
  onCreateWorkspace: (name: string, pixKey?: string) => Promise<string>;
  onDeleteWorkspace: (workspaceId: string) => Promise<void>;
  onUpdateWorkspaceDetails: (name: string, pixKey: string) => Promise<void>;
  onInviteMember: (email: string, role: Exclude<WorkspaceRole, 'admin'>) => Promise<WorkspaceInvite>;
  onAcceptInvite: (invite: WorkspaceInvite) => Promise<void>;
  onDeclineInvite: (inviteId: string) => Promise<void>;
  onCancelInvite: (inviteId: string) => Promise<void>;
  onUpdateMemberRole: (memberUid: string, role: WorkspaceRole) => Promise<void>;
  onRemoveMember: (memberUid: string) => Promise<void>;
  cloudErrorLogs?: AppErrorLogEntry[];
  onClearCloudErrorLogs?: () => Promise<void>;
  onAuthorizeGmailSend: () => Promise<string>;
  onClearGmailAccess: () => void;
}

/**
 * Tela de gestão da Empresa, Equipe, Controle de Acesso (RBAC), Backups e Diagnóstico.
 * Permite criar/trocar empresas, enviar convites por link ou Gmail, gerenciar papéis,
 * exportar backups completos em CSV/SQL e consultar logs de erros (acesso Master/Admin).
 */
export function TeamAccessView({
  currentUid,
  currentUserEmail = '',
  isMaster,
  isBaseMaster = false,
  platformAdmins = [],
  onCreatePlatformAdmin,
  onUpdatePlatformAdmin,
  onDeletePlatformAdmin,
  hasGmailAccess,
  activeWorkspace,
  workspaceLogo,
  logoSaving,
  onUpdateWorkspaceLogo,
  activeRole,
  memberships,
  members,
  pendingInvites,
  sentInvites,
  products,
  categories = [],
  customUnits = [],
  paymentMethods = [],
  ingredients = [],
  ingredientPriceHistory = [],
  recipeItems = [],
  kitItems = [],
  customers,
  sales,
  saleItems,
  payments,
  syncingHistory,
  hasLargeHistory,
  onRefreshHistory,
  onCreateCategory,
  onUpdateCategory,
  onDeleteCategory,
  onCreateCustomUnit,
  onUpdateCustomUnit,
  onDeleteCustomUnit,
  onCreatePaymentMethod,
  onUpdatePaymentMethod,
  onDeletePaymentMethod,
  onInitializeDefaultCatalogs,
  onSelectWorkspace,
  onCreateWorkspace,
  onDeleteWorkspace,
  onUpdateWorkspaceDetails,
  onInviteMember,
  onAcceptInvite,
  onDeclineInvite,
  onCancelInvite,
  onUpdateMemberRole,
  onRemoveMember,
  cloudErrorLogs = [],
  onClearCloudErrorLogs,
  onAuthorizeGmailSend,
  onClearGmailAccess,
}: TeamAccessViewProps) {
  const isAdmin = activeRole === 'admin';
  const canEditCatalogs = canEditWorkspaceData(activeRole);
  const canManageCloudLogs = isAdmin || isMaster;

  const [newCompanyName, setNewCompanyName] = useState('');
  const [newCompanyPixKey, setNewCompanyPixKey] = useState('');
  const [creatingCompany, setCreatingCompany] = useState(false);
  const [createCompanyError, setCreateCompanyError] = useState<string | null>(null);
  const [createCompanySuccess, setCreateCompanySuccess] = useState<string | null>(null);

  const [confirmDeleteWorkspaceId, setConfirmDeleteWorkspaceId] = useState<string | null>(null);
  const [deletingWorkspaceId, setDeletingWorkspaceId] = useState<string | null>(null);
  const [deleteCompanyError, setDeleteCompanyError] = useState<string | null>(null);
  const [deleteCompanySuccess, setDeleteCompanySuccess] = useState<string | null>(null);

  const [companyName, setCompanyName] = useState(activeWorkspace?.name ?? '');
  const [companyPixKey, setCompanyPixKey] = useState(activeWorkspace?.pixKey ?? '');
  const [savingName, setSavingName] = useState(false);
  const [nameFeedback, setNameFeedback] = useState<string | null>(null);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [logoSuccess, setLogoSuccess] = useState<string | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<Exclude<WorkspaceRole, 'admin'>>('operator');
  const [inviting, setInviting] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviteSuccess, setInviteSuccess] = useState<string | null>(null);

  const [emailModalInvite, setEmailModalInvite] = useState<WorkspaceInvite | null>(null);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [emailSendError, setEmailSendError] = useState<string | null>(null);
  const [copiedInviteId, setCopiedInviteId] = useState<string | null>(null);

  const [confirmRemoveUid, setConfirmRemoveUid] = useState<string | null>(null);
  const [memberActionError, setMemberActionError] = useState<string | null>(null);
  const [backupFeedback, setBackupFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [localErrorLogs, setLocalErrorLogs] = useState<AppErrorLogEntry[]>(() => readLocalErrorLogs());
  const [errorSearch, setErrorSearch] = useState('');
  const [errorSourceFilter, setErrorSourceFilter] = useState<'all' | AppErrorSource>('all');
  const [expandedErrorIds, setExpandedErrorIds] = useState<Record<string, boolean>>({});
  const [copiedErrorLog, setCopiedErrorLog] = useState(false);
  const [clearingErrorLogs, setClearingErrorLogs] = useState(false);
  const [errorLogFeedback, setErrorLogFeedback] = useState<string | null>(null);

  // Estado da gestão de Administradores Master no banco (/platformAdmins)
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminLabel, setNewAdminLabel] = useState('');
  const [savingAdmin, setSavingAdmin] = useState(false);
  const [editingAdminId, setEditingAdminId] = useState<string | null>(null);
  const [editAdminEmail, setEditAdminEmail] = useState('');
  const [editAdminLabel, setEditAdminLabel] = useState('');
  const [confirmDeleteAdminId, setConfirmDeleteAdminId] = useState<string | null>(null);
  const [adminFeedback, setAdminFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Estado da gestão de Cadastros Auxiliares no banco (/categories, /customUnits, /paymentMethods)
  const [catalogTab, setCatalogTab] = useState<'categories' | 'units' | 'paymentMethods'>('categories');
  const [catalogFeedback, setCatalogFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [initializingCatalogs, setInitializingCatalogs] = useState(false);

  const [newCategoryName, setNewCategoryName] = useState('');
  const [savingCategory, setSavingCategory] = useState(false);
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [editCategoryName, setEditCategoryName] = useState('');
  const [confirmDeleteCategoryId, setConfirmDeleteCategoryId] = useState<string | null>(null);

  const [newUnitCode, setNewUnitCode] = useState('');
  const [newUnitLabel, setNewUnitLabel] = useState('');
  const [savingUnit, setSavingUnit] = useState(false);
  const [editingUnitId, setEditingUnitId] = useState<string | null>(null);
  const [editUnitCode, setEditUnitCode] = useState('');
  const [editUnitLabel, setEditUnitLabel] = useState('');
  const [confirmDeleteUnitId, setConfirmDeleteUnitId] = useState<string | null>(null);

  const [newPmLabel, setNewPmLabel] = useState('');
  const [newPmCode, setNewPmCode] = useState('');
  const [newPmActive, setNewPmActive] = useState(true);
  const [savingPm, setSavingPm] = useState(false);
  const [editingPmId, setEditingPmId] = useState<string | null>(null);
  const [editPmLabel, setEditPmLabel] = useState('');
  const [editPmCode, setEditPmCode] = useState('');
  const [editPmActive, setEditPmActive] = useState(true);
  const [confirmDeletePmId, setConfirmDeletePmId] = useState<string | null>(null);

  useEffect(() => {
    setLocalErrorLogs(readLocalErrorLogs());
    return subscribeLocalErrorLogs(() => {
      setLocalErrorLogs(readLocalErrorLogs());
    });
  }, []);

  React.useEffect(() => {
    setCompanyName(activeWorkspace?.name ?? '');
    setCompanyPixKey(activeWorkspace?.pixKey ?? '');
    setNameFeedback(null);
  }, [activeWorkspace?.id, activeWorkspace?.name, activeWorkspace?.pixKey]);

  const mergedErrorLogs = useMemo(() => {
    const visibleCloudLogs = canManageCloudLogs ? cloudErrorLogs : [];
    return mergeErrorLogs(visibleCloudLogs, localErrorLogs, activeWorkspace?.id ?? null);
  }, [canManageCloudLogs, cloudErrorLogs, localErrorLogs, activeWorkspace?.id]);

  const filteredErrorLogs = useMemo(() => {
    const term = errorSearch.trim().toLowerCase();
    return mergedErrorLogs.filter((entry) => {
      if (errorSourceFilter !== 'all' && entry.source !== errorSourceFilter) {
        return false;
      }
      if (!term) return true;
      const haystack = `${entry.message} ${entry.path} ${entry.operation} ${entry.userEmail} ${entry.details}`.toLowerCase();
      return haystack.includes(term);
    });
  }, [mergedErrorLogs, errorSearch, errorSourceFilter]);

  const currentBuildId = getAppBuildId();

  const appUrl = typeof window !== 'undefined' ? window.location.origin : '';

  async function handleCreateCompany(e: React.FormEvent) {
    e.preventDefault();
    setCreateCompanyError(null);
    setCreateCompanySuccess(null);
    setCreatingCompany(true);
    try {
      const createdName = newCompanyName.trim();
      await onCreateWorkspace(createdName, newCompanyPixKey);
      setNewCompanyName('');
      setNewCompanyPixKey('');
      setCreateCompanySuccess(`Empresa "${createdName}" criada e selecionada.`);
    } catch (err) {
      setCreateCompanyError(err instanceof Error ? err.message : 'Não foi possível criar a empresa.');
    } finally {
      setCreatingCompany(false);
    }
  }

  async function handleDeleteCompany(workspaceId: string, workspaceName: string) {
    setDeleteCompanyError(null);
    setDeleteCompanySuccess(null);
    setDeletingWorkspaceId(workspaceId);
    try {
      await onDeleteWorkspace(workspaceId);
      setConfirmDeleteWorkspaceId(null);
      setDeleteCompanySuccess(`Empresa "${workspaceName}" excluída permanentemente.`);
    } catch (err) {
      setDeleteCompanyError(err instanceof Error ? err.message : 'Não foi possível excluir a empresa.');
    } finally {
      setDeletingWorkspaceId(null);
    }
  }

  async function handleSaveName(e: React.FormEvent) {
    e.preventDefault();
    setNameFeedback(null);
    setSavingName(true);
    try {
      await onUpdateWorkspaceDetails(companyName, companyPixKey);
      setNameFeedback('Dados da empresa atualizados.');
    } catch (err) {
      setNameFeedback(err instanceof Error ? err.message : 'Erro ao atualizar dados da empresa.');
    } finally {
      setSavingName(false);
    }
  }

  async function handleLogoFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setLogoError(null);
    setLogoSuccess(null);
    try {
      const dataUrl = await resizeLogoFileToDataUrl(file);
      await onUpdateWorkspaceLogo(dataUrl);
      setLogoSuccess('Logo salvo na nuvem e sincronizado com a equipe.');
    } catch (err) {
      setLogoError(err instanceof Error ? err.message : 'Não foi possível carregar ou salvar a imagem.');
    }
  }

  async function handleRemoveLogo() {
    setLogoError(null);
    setLogoSuccess(null);
    try {
      await onUpdateWorkspaceLogo(null);
      setLogoSuccess('Logo removido da nuvem.');
    } catch (err) {
      setLogoError(err instanceof Error ? err.message : 'Não foi possível remover o logotipo.');
    }
  }

  async function handleInviteSubmit(e: React.FormEvent) {
    e.preventDefault();
    setInviteError(null);
    setInviteSuccess(null);
    setInviting(true);
    try {
      const createdInvite = await onInviteMember(inviteEmail, inviteRole);
      setInviteSuccess(
        `Convite registrado para ${createdInvite.invitedEmail}. Confirme abaixo o envio do e-mail via Gmail ou copie o link de acesso.`
      );
      setInviteEmail('');
      setEmailSendError(null);
      setEmailModalInvite(createdInvite);
    } catch (err) {
      setInviteError(err instanceof Error ? err.message : 'Não foi possível criar o convite.');
    } finally {
      setInviting(false);
    }
  }

  async function handleCopyInviteMessage(invite: WorkspaceInvite) {
    const draft = buildInviteEmailDraft(invite, appUrl);
    try {
      await navigator.clipboard.writeText(`${draft.subject}\n\n${draft.body}`);
      setCopiedInviteId(invite.id);
      setTimeout(() => setCopiedInviteId((prev) => (prev === invite.id ? null : prev)), 2500);
    } catch {
      const msg = 'Seu navegador bloqueou a cópia automática. Use o envio por Gmail ou selecione o texto manualmente.';
      setInviteError(msg);
      if (emailModalInvite) {
        setEmailSendError(msg);
      }
    }
  }

  async function handleConfirmSendGmail() {
    if (!emailModalInvite) return;
    setEmailSendError(null);
    setSendingEmail(true);
    const draft = buildInviteEmailDraft(emailModalInvite, appUrl);

    try {
      let token = await onAuthorizeGmailSend();
      try {
        await sendGmailInviteEmail(token, draft);
      } catch (err) {
        if (err instanceof GmailAuthRequiredError) {
          onClearGmailAccess();
          token = await onAuthorizeGmailSend();
          await sendGmailInviteEmail(token, draft);
        } else {
          throw err;
        }
      }
      setInviteSuccess(`E-mail de convite enviado pelo Gmail para ${emailModalInvite.invitedEmail}.`);
      setEmailModalInvite(null);
    } catch (err) {
      setEmailSendError(err instanceof Error ? err.message : 'Falha ao enviar o e-mail pelo Gmail.');
    } finally {
      setSendingEmail(false);
    }
  }

  const emailDraftPreview = emailModalInvite ? buildInviteEmailDraft(emailModalInvite, appUrl) : null;

  function handleExportDatabaseCsv() {
    const csv = buildWorkspaceCsvBackup({
      workspace: activeWorkspace,
      products,
      categories,
      customUnits,
      paymentMethods,
      ingredients,
      ingredientPriceHistory,
      recipeItems,
      kitItems,
      customers,
      sales,
      saleItems,
      payments,
    });
    const slug = buildWorkspaceSlug(activeWorkspace?.name);
    const today = getTodayISODate();
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    triggerBlobDownload(blob, `backup-${slug}-${today}.csv`);
    setBackupFeedback({ type: 'success', text: 'Backup CSV gerado com sucesso.' });
  }

  function handleExportDatabaseSql() {
    const sql = buildWorkspaceSqlBackup({
      workspace: activeWorkspace,
      products,
      customers,
      sales,
      saleItems,
      payments,
    });
    const slug = buildWorkspaceSlug(activeWorkspace?.name);
    const today = getTodayISODate();
    const blob = new Blob([sql], { type: 'application/sql;charset=utf-8;' });
    triggerBlobDownload(blob, `backup-${slug}-${today}.sql`);
    setBackupFeedback({ type: 'success', text: 'Backup SQL gerado com sucesso.' });
  }

  async function handleCopyErrorLogs() {
    setErrorLogFeedback(null);
    const report = formatErrorLogReport(filteredErrorLogs, activeWorkspace?.name);
    try {
      await navigator.clipboard.writeText(report);
      setCopiedErrorLog(true);
      setTimeout(() => setCopiedErrorLog(false), 2500);
    } catch {
      setErrorLogFeedback('Seu navegador bloqueou a cópia automática. Selecione e copie manualmente.');
    }
  }

  async function handleClearErrorLogs() {
    setErrorLogFeedback(null);
    setClearingErrorLogs(true);
    try {
      clearLocalErrorLogs();
      if (canManageCloudLogs && activeWorkspace && onClearCloudErrorLogs) {
        await onClearCloudErrorLogs();
      }
      setExpandedErrorIds({});
      setErrorLogFeedback('Histórico de erros limpo.');
    } catch (err) {
      setErrorLogFeedback(err instanceof Error ? err.message : 'Não foi possível limpar o histórico de erros.');
    } finally {
      setClearingErrorLogs(false);
    }
  }

  /** Cria novo administrador Master no banco de dados. */
  async function handleCreateAdminSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!onCreatePlatformAdmin) return;
    setAdminFeedback(null);
    setSavingAdmin(true);
    try {
      await onCreatePlatformAdmin({ email: newAdminEmail, label: newAdminLabel });
      setNewAdminEmail('');
      setNewAdminLabel('');
      setAdminFeedback({ type: 'success', text: 'Administrador Master salvo no banco de dados.' });
    } catch (err) {
      setAdminFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Não foi possível cadastrar o administrador Master.',
      });
    } finally {
      setSavingAdmin(false);
    }
  }

  /** Atualiza e-mail ou descrição de um administrador Master cadastrado no banco. */
  async function handleSaveAdminEdit(adminId: string) {
    if (!onUpdatePlatformAdmin) return;
    setAdminFeedback(null);
    setSavingAdmin(true);
    try {
      await onUpdatePlatformAdmin(adminId, { email: editAdminEmail, label: editAdminLabel });
      setEditingAdminId(null);
      setAdminFeedback({ type: 'success', text: 'Administrador Master atualizado.' });
    } catch (err) {
      setAdminFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Não foi possível atualizar o administrador Master.',
      });
    } finally {
      setSavingAdmin(false);
    }
  }

  /** Remove um administrador Master do banco de dados. */
  async function handleDeleteAdmin(adminId: string) {
    if (!onDeletePlatformAdmin) return;
    setAdminFeedback(null);
    setSavingAdmin(true);
    try {
      await onDeletePlatformAdmin(adminId);
      setConfirmDeleteAdminId(null);
      setAdminFeedback({ type: 'success', text: 'Administrador Master removido do banco de dados.' });
    } catch (err) {
      setAdminFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Não foi possível remover o administrador Master.',
      });
    } finally {
      setSavingAdmin(false);
    }
  }

  /** Importa categorias, unidades básicas e formas de pagamento padrão para o banco desta empresa. */
  async function handleImportDefaultCatalogs() {
    if (!onInitializeDefaultCatalogs) return;
    setCatalogFeedback(null);
    setInitializingCatalogs(true);
    try {
      const res = (await onInitializeDefaultCatalogs()) as
        | { addedCategories?: number; addedUnits?: number; addedPaymentMethods?: number }
        | undefined;
      const addedTotal =
        (res?.addedCategories ?? 0) + (res?.addedUnits ?? 0) + (res?.addedPaymentMethods ?? 0);
      setCatalogFeedback({
        type: 'success',
        text:
          addedTotal > 0
            ? `Importado para o banco: ${res?.addedCategories ?? 0} categoria(s), ${res?.addedUnits ?? 0} unidade(s) e ${res?.addedPaymentMethods ?? 0} forma(s) de pagamento.`
            : 'Todos os cadastros padrão (categorias, unidades básicas e formas de pagamento) já estavam salvos no banco.',
      });
    } catch (err) {
      setCatalogFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Não foi possível importar os cadastros padrão.',
      });
    } finally {
      setInitializingCatalogs(false);
    }
  }

  /** Cria uma categoria na coleção `/categories`. */
  async function handleCreateCategorySubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!onCreateCategory) return;
    setCatalogFeedback(null);
    setSavingCategory(true);
    try {
      const created = await onCreateCategory({ name: newCategoryName });
      setNewCategoryName('');
      setCatalogFeedback({ type: 'success', text: `Categoria "${created.name}" salva no banco.` });
    } catch (err) {
      setCatalogFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erro ao salvar categoria.',
      });
    } finally {
      setSavingCategory(false);
    }
  }

  /** Renomeia categoria existente no banco e propaga aos produtos vinculados. */
  async function handleSaveCategoryEdit(categoryId: string) {
    if (!onUpdateCategory) return;
    setCatalogFeedback(null);
    setSavingCategory(true);
    try {
      await onUpdateCategory(categoryId, { name: editCategoryName });
      setEditingCategoryId(null);
      setCatalogFeedback({ type: 'success', text: 'Categoria atualizada no banco e nos produtos vinculados.' });
    } catch (err) {
      setCatalogFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erro ao atualizar categoria.',
      });
    } finally {
      setSavingCategory(false);
    }
  }

  /** Exclui uma categoria não utilizada no banco. */
  async function handleDeleteCategoryConfirm(categoryId: string) {
    if (!onDeleteCategory) return;
    setCatalogFeedback(null);
    setSavingCategory(true);
    try {
      await onDeleteCategory(categoryId);
      setConfirmDeleteCategoryId(null);
      setCatalogFeedback({ type: 'success', text: 'Categoria excluída do banco de dados.' });
    } catch (err) {
      setConfirmDeleteCategoryId(null);
      setCatalogFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erro ao excluir categoria.',
      });
    } finally {
      setSavingCategory(false);
    }
  }

  /** Cria unidade de medida personalizada no banco da empresa. */
  async function handleCreateUnitSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!onCreateCustomUnit) return;
    setCatalogFeedback(null);
    setSavingUnit(true);
    try {
      const created = await onCreateCustomUnit({ code: newUnitCode, label: newUnitLabel });
      setNewUnitCode('');
      setNewUnitLabel('');
      setCatalogFeedback({ type: 'success', text: `Unidade "${created.code}" cadastrada no banco.` });
    } catch (err) {
      setCatalogFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erro ao cadastrar unidade.',
      });
    } finally {
      setSavingUnit(false);
    }
  }

  /** Atualiza unidade personalizada e propaga nova sigla para os registros vinculados. */
  async function handleSaveUnitEdit(unitId: string) {
    if (!onUpdateCustomUnit) return;
    setCatalogFeedback(null);
    setSavingUnit(true);
    try {
      await onUpdateCustomUnit(unitId, { code: editUnitCode, label: editUnitLabel });
      setEditingUnitId(null);
      setCatalogFeedback({ type: 'success', text: 'Unidade atualizada no banco de dados.' });
    } catch (err) {
      setCatalogFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erro ao atualizar unidade.',
      });
    } finally {
      setSavingUnit(false);
    }
  }

  /** Exclui unidade cadastrada no banco quando não está em uso. */
  async function handleDeleteUnitConfirm(unitId: string) {
    if (!onDeleteCustomUnit) return;
    setCatalogFeedback(null);
    setSavingUnit(true);
    try {
      await onDeleteCustomUnit(unitId);
      setConfirmDeleteUnitId(null);
      setCatalogFeedback({ type: 'success', text: 'Unidade excluída do banco de dados.' });
    } catch (err) {
      setConfirmDeleteUnitId(null);
      setCatalogFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erro ao excluir unidade.',
      });
    } finally {
      setSavingUnit(false);
    }
  }

  /** Cria uma forma de pagamento dinâmica no banco da empresa. */
  async function handleCreatePmSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!onCreatePaymentMethod) return;
    setCatalogFeedback(null);
    setSavingPm(true);
    try {
      const created = await onCreatePaymentMethod({
        label: newPmLabel,
        code: newPmCode || normalizePaymentMethodCode(newPmLabel),
        active: newPmActive,
      });
      setNewPmLabel('');
      setNewPmCode('');
      setNewPmActive(true);
      setCatalogFeedback({ type: 'success', text: `Forma de pagamento "${created.label}" salva no banco.` });
    } catch (err) {
      setCatalogFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erro ao cadastrar forma de pagamento.',
      });
    } finally {
      setSavingPm(false);
    }
  }

  /** Salva edição de uma forma de pagamento no banco. */
  async function handleSavePmEdit(methodId: string) {
    if (!onUpdatePaymentMethod) return;
    setCatalogFeedback(null);
    setSavingPm(true);
    try {
      await onUpdatePaymentMethod(methodId, {
        label: editPmLabel,
        code: editPmCode,
        active: editPmActive,
      });
      setEditingPmId(null);
      setCatalogFeedback({ type: 'success', text: 'Forma de pagamento atualizada.' });
    } catch (err) {
      setCatalogFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erro ao atualizar forma de pagamento.',
      });
    } finally {
      setSavingPm(false);
    }
  }

  /** Exclui uma forma de pagamento sem pagamentos vinculados. */
  async function handleDeletePmConfirm(methodId: string) {
    if (!onDeletePaymentMethod) return;
    setCatalogFeedback(null);
    setSavingPm(true);
    try {
      await onDeletePaymentMethod(methodId);
      setConfirmDeletePmId(null);
      setCatalogFeedback({ type: 'success', text: 'Forma de pagamento excluída do banco.' });
    } catch (err) {
      setConfirmDeletePmId(null);
      setCatalogFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erro ao excluir forma de pagamento.',
      });
    } finally {
      setSavingPm(false);
    }
  }

  const SOURCE_LABELS: Record<AppErrorSource, string> = {
    firestore: 'Banco de dados',
    runtime: 'Execução',
    promise: 'Assíncrono',
    boundary: 'Interface',
    action: 'Operação',
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="hidden md:block">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Equipe e Acesso Compartilhado</h1>
        <p className="text-sm text-slate-600 mt-1">
          Convide outros usuários por e-mail Google para visualizar e operar a mesma empresa em tempo real.
        </p>
      </div>

      {/* Master User Callout & Explicit Company Creation */}
      {isMaster && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-4">
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-slate-900 shrink-0 mt-0.5" />
            <div className="space-y-1 text-sm">
              <p className="font-semibold text-slate-900">Conta Master ativa</p>
              <p className="text-slate-600">
                Você está conectado como usuário Master (
                <span className="font-mono text-xs">{currentUserEmail || 'usuário autenticado'}</span>).
                Crie empresas abaixo quando desejar e convide os usuários autorizados por e-mail Google.
              </p>
            </div>
          </div>

          <form onSubmit={handleCreateCompany} className="pt-4 border-t border-slate-100 space-y-3">
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-slate-700" />
              <h2 className="text-sm font-semibold text-slate-900">Criar nova empresa</h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <input
                type="text"
                required
                maxLength={BLUEPRINT_LIMITS.WORKSPACE_NAME_MAX}
                value={newCompanyName}
                onChange={(e) => setNewCompanyName(e.target.value)}
                placeholder="Nome da empresa (ex.: Empório Bom Preço)"
                className="sm:col-span-5 min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
              <input
                type="text"
                maxLength={BLUEPRINT_LIMITS.WORKSPACE_PIX_KEY_MAX}
                value={newCompanyPixKey}
                onChange={(e) => setNewCompanyPixKey(e.target.value)}
                placeholder="Chave Pix (opcional)"
                className="sm:col-span-5 min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
              <button
                type="submit"
                disabled={creatingCompany}
                className="sm:col-span-2 min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap disabled:opacity-60"
              >
                <Plus className="w-4 h-4" />
                {creatingCompany ? 'Criando...' : 'Criar Empresa'}
              </button>
            </div>
            {createCompanySuccess && <p className="text-xs text-emerald-700">{createCompanySuccess}</p>}
            {createCompanyError && <p className="text-xs text-red-700">{createCompanyError}</p>}
          </form>

          {memberships.length > 0 && (
            <div className="pt-4 border-t border-slate-100 space-y-3">
              <h2 className="text-sm font-semibold text-slate-900">
                Empresas cadastradas ({memberships.length})
              </h2>
              {deleteCompanySuccess && <p className="text-xs text-emerald-700">{deleteCompanySuccess}</p>}
              {deleteCompanyError && <p className="text-xs text-red-700">{deleteCompanyError}</p>}
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                {memberships.map((ws) => {
                  const isActiveWs = activeWorkspace?.id === ws.workspaceId;
                  const isConfirming = confirmDeleteWorkspaceId === ws.workspaceId;
                  const isDeleting = deletingWorkspaceId === ws.workspaceId;
                  return (
                    <div
                      key={ws.workspaceId}
                      className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">
                          {ws.workspaceName}
                          {isActiveWs && (
                            <span className="ml-2 text-xs font-normal text-emerald-700">(Ativa)</span>
                          )}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {!isActiveWs && !isConfirming && (
                          <button
                            type="button"
                            onClick={() => onSelectWorkspace(ws.workspaceId)}
                            className="min-h-[36px] px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                          >
                            Abrir
                          </button>
                        )}
                        {isConfirming ? (
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs text-red-700 font-medium">Apagar todos os dados?</span>
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => void handleDeleteCompany(ws.workspaceId, ws.workspaceName)}
                              className="min-h-[36px] px-3 py-1.5 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-lg disabled:opacity-60"
                            >
                              {isDeleting ? 'Excluindo...' : 'Confirmar'}
                            </button>
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => setConfirmDeleteWorkspaceId(null)}
                              className="min-h-[36px] px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                            >
                              Cancelar
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteCompanyError(null);
                              setConfirmDeleteWorkspaceId(ws.workspaceId);
                            }}
                            aria-label={`Excluir empresa ${ws.workspaceName}`}
                            className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Excluir empresa
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Administradores Master adicionais salvos no Firestore (/platformAdmins) */}
          <div className="pt-4 border-t border-slate-100 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Administradores Master no Banco ({platformAdmins.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Adicione, edite ou remova contas com acesso Master global armazenadas no banco de dados.
                </p>
              </div>
            </div>

            {adminFeedback && (
              <div
                className={`p-2.5 text-xs rounded-lg border ${
                  adminFeedback.type === 'error'
                    ? 'text-red-800 bg-red-50 border-red-200'
                    : 'text-emerald-800 bg-emerald-50 border-emerald-200'
                }`}
              >
                {adminFeedback.text}
              </div>
            )}

            {isBaseMaster && onCreatePlatformAdmin && (
              <form onSubmit={handleCreateAdminSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <input
                  type="email"
                  required
                  maxLength={BLUEPRINT_LIMITS.EMAIL_MAX}
                  value={newAdminEmail}
                  onChange={(e) => setNewAdminEmail(e.target.value)}
                  placeholder="E-mail Google do administrador Master"
                  className="sm:col-span-5 min-h-[42px] sm:min-h-0 px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
                <input
                  type="text"
                  maxLength={BLUEPRINT_LIMITS.PLATFORM_ADMIN_LABEL_MAX}
                  value={newAdminLabel}
                  onChange={(e) => setNewAdminLabel(e.target.value)}
                  placeholder="Nome ou observação (opcional)"
                  className="sm:col-span-5 min-h-[42px] sm:min-h-0 px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
                <button
                  type="submit"
                  disabled={savingAdmin}
                  className="sm:col-span-2 min-h-[42px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg disabled:opacity-60 whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Adicionar
                </button>
              </form>
            )}

            {platformAdmins.length === 0 ? (
              <p className="text-xs text-slate-500 border border-dashed border-slate-200 rounded-lg p-3">
                Nenhum administrador Master adicional cadastrado no banco até o momento.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                {platformAdmins.map((admin) => {
                  const isEditingThis = editingAdminId === admin.id;
                  const isDeletingThis = confirmDeleteAdminId === admin.id;
                  return (
                    <div
                      key={admin.id}
                      className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-sm"
                    >
                      {isEditingThis ? (
                        <div className="flex-1 grid grid-cols-1 sm:grid-cols-12 gap-2">
                          <input
                            type="email"
                            required
                            maxLength={BLUEPRINT_LIMITS.EMAIL_MAX}
                            value={editAdminEmail}
                            onChange={(e) => setEditAdminEmail(e.target.value)}
                            className="sm:col-span-5 px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                          />
                          <input
                            type="text"
                            maxLength={BLUEPRINT_LIMITS.PLATFORM_ADMIN_LABEL_MAX}
                            value={editAdminLabel}
                            onChange={(e) => setEditAdminLabel(e.target.value)}
                            placeholder="Descrição"
                            className="sm:col-span-4 px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                          />
                          <div className="sm:col-span-3 flex items-center gap-1.5 justify-end">
                            <button
                              type="button"
                              disabled={savingAdmin}
                              onClick={() => void handleSaveAdminEdit(admin.id)}
                              className="min-h-[34px] px-2.5 text-xs font-medium text-white bg-slate-900 rounded-lg"
                            >
                              Salvar
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingAdminId(null)}
                              className="min-h-[34px] px-2.5 text-xs text-slate-700 bg-slate-100 rounded-lg"
                            >
                              Cancelar
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="min-w-0">
                            <p className="font-mono text-xs font-medium text-slate-900 truncate">{admin.email}</p>
                            {admin.label && <p className="text-xs text-slate-500 truncate">{admin.label}</p>}
                          </div>
                          {isBaseMaster && (
                            <div className="flex items-center gap-1.5 shrink-0">
                              {isDeletingThis ? (
                                <>
                                  <button
                                    type="button"
                                    disabled={savingAdmin}
                                    onClick={() => void handleDeleteAdmin(admin.id)}
                                    className="min-h-[34px] px-2.5 text-xs font-medium text-white bg-red-700 rounded-lg"
                                  >
                                    Confirmar
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteAdminId(null)}
                                    className="min-h-[34px] px-2.5 text-xs text-slate-700 bg-slate-100 rounded-lg"
                                  >
                                    Cancelar
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setAdminFeedback(null);
                                      setEditingAdminId(admin.id);
                                      setEditAdminEmail(admin.email);
                                      setEditAdminLabel(admin.label);
                                    }}
                                    aria-label={`Editar administrador ${admin.email}`}
                                    className="min-h-[34px] px-2.5 inline-flex items-center gap-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                    Editar
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteAdminId(admin.id)}
                                    aria-label={`Remover administrador ${admin.email}`}
                                    className="min-h-[34px] px-2.5 inline-flex items-center gap-1 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    Excluir
                                  </button>
                                </>
                              )}
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Pending Invitations Received */}
      {pendingInvites.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Convites recebidos para você</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Aceite um convite abaixo para acessar os dados compartilhados de outra empresa.
            </p>
          </div>
          <div className="divide-y divide-slate-100">
            {pendingInvites.map((invite) => (
              <div key={invite.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-slate-900">{invite.workspaceName}</p>
                  <p className="text-xs text-slate-500">
                    Convidado por {invite.invitedByEmail} · Perfil: {WORKSPACE_ROLE_LABELS[invite.role]}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setMemberActionError(null);
                      void onDeclineInvite(invite.id).catch((err) => {
                        setMemberActionError(
                          err instanceof Error ? err.message : 'Não foi possível recusar o convite.'
                        );
                      });
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                  >
                    <X className="w-3.5 h-3.5" />
                    Recusar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMemberActionError(null);
                      void onAcceptInvite(invite).catch((err) => {
                        setMemberActionError(
                          err instanceof Error ? err.message : 'Não foi possível aceitar o convite.'
                        );
                      });
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Aceitar Acesso
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {!activeWorkspace ? (
        <div className="bg-white border border-slate-200 rounded-xl p-6 text-center space-y-2">
          <p className="text-sm font-semibold text-slate-900">Nenhuma empresa ativa no momento</p>
          <p className="text-xs text-slate-500">
            Crie uma empresa acima para começar a cadastrar clientes, produtos, vendas e convidar usuários.
          </p>
        </div>
      ) : (
        <>
          {/* Workspace Info & Switcher */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-5">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <form onSubmit={handleSaveName} className="space-y-4">
                <div className="space-y-3">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Nome da empresa ativa</label>
                    <input
                      type="text"
                      required
                      disabled={!isAdmin}
                      maxLength={BLUEPRINT_LIMITS.WORKSPACE_NAME_MAX}
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg disabled:bg-slate-50 disabled:text-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-900"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Chave Pix da empresa</label>
                    <input
                      type="text"
                      disabled={!isAdmin}
                      maxLength={BLUEPRINT_LIMITS.WORKSPACE_PIX_KEY_MAX}
                      value={companyPixKey}
                      onChange={(e) => setCompanyPixKey(e.target.value)}
                      placeholder="CPF, CNPJ, e-mail, telefone ou chave aleatória"
                      className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg disabled:bg-slate-50 disabled:text-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-900"
                    />
                    <p className="text-xs text-slate-500 mt-1">
                      Exibida no relatório de saldo devedor e nas cobranças enviadas pelo WhatsApp.
                    </p>
                  </div>

                  {isAdmin && (
                    <div className="flex items-center gap-3">
                      <button
                        type="submit"
                        disabled={savingName}
                        className="min-h-[44px] sm:min-h-0 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap disabled:opacity-60"
                      >
                        {savingName ? 'Salvando...' : 'Salvar'}
                      </button>
                      {nameFeedback && <p className="text-xs text-emerald-700 font-medium">{nameFeedback}</p>}
                    </div>
                  )}
                </div>

                <div className="pt-2 border-t border-slate-100 space-y-2">
                  <label className="block text-sm font-medium text-slate-700">
                    Logo da empresa (salvo na nuvem para toda a equipe)
                  </label>
                  <div className="flex flex-wrap items-center gap-3">
                    {workspaceLogo ? (
                      <img
                        src={workspaceLogo}
                        alt={activeWorkspace?.name ?? 'Logo'}
                        className="h-11 max-w-[140px] w-auto object-contain rounded border border-slate-200 bg-white p-1"
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-lg bg-slate-900 text-white font-display font-bold text-sm flex items-center justify-center shrink-0">
                        {getCompanyInitials(activeWorkspace?.name || 'Empresa')}
                      </div>
                    )}

                    {isAdmin && (
                      <>
                        <input
                          ref={logoInputRef}
                          type="file"
                          accept="image/*"
                          onChange={handleLogoFileChange}
                          className="hidden"
                        />
                        <button
                          type="button"
                          disabled={logoSaving}
                          onClick={() => logoInputRef.current?.click()}
                          className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg disabled:opacity-60"
                        >
                          <ImagePlus className="w-3.5 h-3.5" />
                          {logoSaving ? 'Salvando na nuvem...' : workspaceLogo ? 'Trocar logo' : 'Enviar logo'}
                        </button>
                        {workspaceLogo && (
                          <button
                            type="button"
                            disabled={logoSaving}
                            onClick={() => void handleRemoveLogo()}
                            className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg disabled:opacity-60"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Remover
                          </button>
                        )}
                      </>
                    )}
                  </div>
                  {logoSuccess && <p className="text-xs text-emerald-700">{logoSuccess}</p>}
                  {logoError && <p className="text-xs text-red-700">{logoError}</p>}
                </div>
              </form>

              <div className="space-y-3">
                <label className="block text-sm font-medium text-slate-700">
                  Empresas disponíveis ({memberships.length})
                </label>
                <select
                  value={activeWorkspace?.id ?? ''}
                  onChange={(e) => onSelectWorkspace(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                >
                  {memberships.map((m) => (
                    <option key={m.workspaceId} value={m.workspaceId}>
                      {m.workspaceName} ({WORKSPACE_ROLE_LABELS[m.role]})
                    </option>
                  ))}
                </select>
                <p className="text-xs text-slate-500">
                  Seu perfil nesta empresa: <span className="font-medium text-slate-900">{WORKSPACE_ROLE_LABELS[activeRole]}</span>
                </p>
              </div>
            </div>
          </div>

      {/* Invite New Collaborator (Admin / Master only) */}
      {isAdmin && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Convidar usuário por e-mail Google</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Crie o convite e envie uma notificação por e-mail via Gmail ou copie o link direto para o colaborador entrar.
            </p>
          </div>

          {inviteError && (
            <div className="p-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg">{inviteError}</div>
          )}
          {inviteSuccess && (
            <div className="p-3 text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg">
              {inviteSuccess}
            </div>
          )}

          <form onSubmit={handleInviteSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-6">
              <label className="block text-xs font-medium text-slate-600 mb-1">E-mail Google do usuário *</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="colaborador@gmail.com"
                  className="w-full min-h-[44px] sm:min-h-0 pl-9 pr-3 py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs font-medium text-slate-600 mb-1">Permissão</label>
              <select
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as Exclude<WorkspaceRole, 'admin'>)}
                className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
              >
                <option value="operator">Operador (ver e registrar)</option>
                <option value="viewer">Visualizador (somente leitura)</option>
              </select>
            </div>

            <div className="md:col-span-3">
              <button
                type="submit"
                disabled={inviting}
                className="w-full min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap disabled:opacity-60"
              >
                <UserPlus className="w-4 h-4" />
                {inviting ? 'Salvando...' : 'Convidar Usuário'}
              </button>
            </div>
          </form>

          {sentInvites.length > 0 && (
            <div className="pt-4 border-t border-slate-200 space-y-2">
              <p className="text-xs font-medium text-slate-500">Convites pendentes ({sentInvites.length})</p>
              <div className="divide-y divide-slate-100">
                {sentInvites.map((inv) => (
                  <div
                    key={inv.id}
                    className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm"
                  >
                    <div className="min-w-0">
                      <span className="font-mono text-xs text-slate-900">{inv.invitedEmail}</span>
                      <span className="text-slate-300 mx-2" aria-hidden="true">·</span>
                      <span className="text-xs text-slate-500">{WORKSPACE_ROLE_LABELS[inv.role]}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEmailSendError(null);
                          setEmailModalInvite(inv);
                        }}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-md whitespace-nowrap"
                      >
                        <Send className="w-3.5 h-3.5" />
                        Enviar por Gmail
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleCopyInviteMessage(inv)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md whitespace-nowrap"
                      >
                        {copiedInviteId === inv.id ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-700" />
                            Copiado
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            Copiar convite
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setInviteError(null);
                          void onCancelInvite(inv.id).catch((err) => {
                            setInviteError(err instanceof Error ? err.message : 'Erro ao cancelar convite.');
                          });
                        }}
                        className="text-xs text-red-700 hover:underline whitespace-nowrap ml-1"
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Team Members Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">Membros com acesso ({members.length})</h2>
        </div>

        {memberActionError && (
          <div className="mx-5 mt-4 p-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg">
            {memberActionError}
          </div>
        )}

        <div className="md:hidden divide-y divide-slate-100">
          {members.map((member) => {
            const isOwnerRow = activeWorkspace ? member.uid === activeWorkspace.ownerId : false;
            const isSelf = member.uid === currentUid;
            return (
              <div key={member.uid} className="p-4 space-y-3">
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900 truncate">
                    {member.displayName || 'Usuário'}
                    {isSelf && <span className="text-xs text-slate-400 font-normal ml-1.5">(você)</span>}
                  </p>
                  <p className="font-mono text-xs text-slate-500 truncate mt-0.5">{member.email}</p>
                </div>

                <div className="flex items-center justify-between gap-2">
                  {isAdmin && !isOwnerRow ? (
                    <select
                      value={member.role}
                      onChange={(e) => {
                        setMemberActionError(null);
                        void onUpdateMemberRole(member.uid, e.target.value as WorkspaceRole).catch((err) => {
                          setMemberActionError(
                            err instanceof Error ? err.message : 'Não foi possível alterar a permissão.'
                          );
                        });
                      }}
                      className="flex-1 min-h-[44px] px-3 py-2 text-base bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900"
                    >
                      <option value="admin">Administrador</option>
                      <option value="operator">Operador</option>
                      <option value="viewer">Visualizador</option>
                    </select>
                  ) : (
                    <span className="text-xs font-medium text-slate-700">
                      {WORKSPACE_ROLE_LABELS[member.role]}
                      {isOwnerRow ? ' · Proprietário' : ''}
                    </span>
                  )}

                  {isAdmin && !isOwnerRow && (
                    confirmRemoveUid === member.uid ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setMemberActionError(null);
                            void onRemoveMember(member.uid).catch((err) => {
                              setMemberActionError(
                                err instanceof Error ? err.message : 'Não foi possível remover o membro.'
                              );
                            });
                            setConfirmRemoveUid(null);
                          }}
                          className="min-h-[44px] px-3 text-xs font-medium text-white bg-red-700 rounded-lg"
                        >
                          Confirmar
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmRemoveUid(null)}
                          className="min-h-[44px] px-3 text-xs text-slate-700 bg-slate-100 rounded-lg"
                        >
                          Cancelar
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmRemoveUid(member.uid)}
                        aria-label={`Revogar acesso de ${member.email}`}
                        className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-slate-600 bg-white border border-slate-200 rounded-lg"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="py-2.5 px-5">Usuário</th>
                <th className="py-2.5 px-4">E-mail</th>
                <th className="py-2.5 px-4">Perfil</th>
                {isAdmin && <th className="py-2.5 px-5 text-right">Ações</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {members.map((member) => {
                const isOwnerRow = activeWorkspace ? member.uid === activeWorkspace.ownerId : false;
                const isSelf = member.uid === currentUid;
                return (
                  <tr key={member.uid} className="hover:bg-slate-50">
                    <td className="py-2.5 px-5 font-medium text-slate-900">
                      {member.displayName || 'Usuário'}
                      {isSelf && <span className="text-xs text-slate-400 ml-2">(você)</span>}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-xs text-slate-600">{member.email}</td>
                    <td className="py-2.5 px-4">
                      {isAdmin && !isOwnerRow ? (
                        <select
                          value={member.role}
                          onChange={(e) => {
                            setMemberActionError(null);
                            void onUpdateMemberRole(member.uid, e.target.value as WorkspaceRole).catch((err) => {
                              setMemberActionError(
                                err instanceof Error ? err.message : 'Não foi possível alterar a permissão.'
                              );
                            });
                          }}
                          className="px-2.5 py-1 text-xs bg-white border border-slate-300 rounded-md text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900"
                        >
                          <option value="admin">Administrador</option>
                          <option value="operator">Operador</option>
                          <option value="viewer">Visualizador</option>
                        </select>
                      ) : (
                        <span className="text-xs font-medium text-slate-700">
                          {WORKSPACE_ROLE_LABELS[member.role]}
                          {isOwnerRow ? ' · Proprietário' : ''}
                        </span>
                      )}
                    </td>
                    {isAdmin && (
                      <td className="py-2.5 px-5 text-right">
                        {!isOwnerRow && (
                          confirmRemoveUid === member.uid ? (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setMemberActionError(null);
                                  void onRemoveMember(member.uid).catch((err) => {
                                    setMemberActionError(
                                      err instanceof Error ? err.message : 'Não foi possível remover o membro.'
                                    );
                                  });
                                  setConfirmRemoveUid(null);
                                }}
                                className="text-xs font-medium text-red-700 hover:underline"
                              >
                                Confirmar
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmRemoveUid(null)}
                                className="text-xs text-slate-500 hover:text-slate-800"
                              >
                                Cancelar
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmRemoveUid(member.uid)}
                              title="Revogar acesso"
                              className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Cadastros Auxiliares no Banco de Dados (Categorias, Unidades e Formas de Pagamento) */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-slate-900">Cadastros Auxiliares no Banco de Dados</h2>
            <p className="text-xs text-slate-500">
              Edite ou exclua categorias de produtos, unidades de medida básicas e personalizadas e formas de pagamento direto no banco da empresa.
            </p>
          </div>
          {canEditCatalogs && onInitializeDefaultCatalogs && (
            <button
              type="button"
              disabled={initializingCatalogs}
              onClick={() => void handleImportDefaultCatalogs()}
              className="min-h-[40px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap disabled:opacity-60 shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {initializingCatalogs ? 'Importando...' : 'Importar padrões para o banco'}
            </button>
          )}
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto self-start w-full sm:w-auto">
          <button
            type="button"
            onClick={() => {
              setCatalogFeedback(null);
              setCatalogTab('categories');
            }}
            className={`flex-1 sm:flex-none min-h-[38px] sm:min-h-0 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              catalogTab === 'categories' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Categorias ({categories.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setCatalogFeedback(null);
              setCatalogTab('units');
            }}
            className={`flex-1 sm:flex-none min-h-[38px] sm:min-h-0 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              catalogTab === 'units' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Unidades ({customUnits.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setCatalogFeedback(null);
              setCatalogTab('paymentMethods');
            }}
            className={`flex-1 sm:flex-none min-h-[38px] sm:min-h-0 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              catalogTab === 'paymentMethods'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Formas de Pagamento ({paymentMethods.length})
          </button>
        </div>

        {catalogFeedback && (
          <div
            className={`p-3 text-xs rounded-lg border ${
              catalogFeedback.type === 'error'
                ? 'text-red-800 bg-red-50 border-red-200'
                : 'text-emerald-800 bg-emerald-50 border-emerald-200'
            }`}
          >
            {catalogFeedback.text}
          </div>
        )}

        {catalogTab === 'categories' && (
          <div className="space-y-3">
            {canEditCatalogs && onCreateCategory && (
              <form onSubmit={handleCreateCategorySubmit} className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  required
                  maxLength={BLUEPRINT_LIMITS.PRODUCT_CATEGORY_MAX}
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  placeholder="Nova categoria (ex.: Confeitaria, Bebidas)"
                  className="flex-1 min-h-[42px] sm:min-h-0 px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
                <button
                  type="submit"
                  disabled={savingCategory}
                  className="min-h-[42px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg disabled:opacity-60 whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Adicionar Categoria
                </button>
              </form>
            )}

            {categories.length === 0 ? (
              <div className="border border-dashed border-slate-200 rounded-lg p-4 text-xs text-slate-500 text-center">
                Nenhuma categoria salva no banco ainda. Use "Importar padrões para o banco" ou adicione uma acima.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                {categories.map((cat) => {
                  const usageCount = products.filter(
                    (p) => p.category.trim().toLowerCase() === cat.name.trim().toLowerCase()
                  ).length;
                  const isEditingThis = editingCategoryId === cat.id;
                  const isDeletingThis = confirmDeleteCategoryId === cat.id;
                  return (
                    <div
                      key={cat.id}
                      className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-sm"
                    >
                      {isEditingThis ? (
                        <div className="flex-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                          <input
                            type="text"
                            required
                            maxLength={BLUEPRINT_LIMITS.PRODUCT_CATEGORY_MAX}
                            value={editCategoryName}
                            onChange={(e) => setEditCategoryName(e.target.value)}
                            className="flex-1 px-2.5 py-1.5 text-sm bg-white border border-slate-300 rounded-lg"
                          />
                          <div className="flex items-center gap-1.5 justify-end">
                            <button
                              type="button"
                              disabled={savingCategory}
                              onClick={() => void handleSaveCategoryEdit(cat.id)}
                              className="min-h-[36px] px-3 text-xs font-medium text-white bg-slate-900 rounded-lg"
                            >
                              Salvar
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingCategoryId(null)}
                              className="min-h-[36px] px-3 text-xs text-slate-700 bg-slate-100 rounded-lg"
                            >
                              Cancelar
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="min-w-0">
                            <p className="font-medium text-slate-900 truncate">{cat.name}</p>
                            <p className="text-xs text-slate-500">
                              {usageCount} {usageCount === 1 ? 'produto vinculado' : 'produtos vinculados'}
                            </p>
                          </div>
                          {canEditCatalogs && (
                            <div className="flex items-center gap-1.5 shrink-0">
                              {isDeletingThis ? (
                                <>
                                  <button
                                    type="button"
                                    disabled={savingCategory}
                                    onClick={() => void handleDeleteCategoryConfirm(cat.id)}
                                    className="min-h-[36px] px-3 text-xs font-medium text-white bg-red-700 rounded-lg"
                                  >
                                    Confirmar
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteCategoryId(null)}
                                    className="min-h-[36px] px-3 text-xs text-slate-700 bg-slate-100 rounded-lg"
                                  >
                                    Cancelar
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setCatalogFeedback(null);
                                      setEditingCategoryId(cat.id);
                                      setEditCategoryName(cat.name);
                                    }}
                                    aria-label={`Editar categoria ${cat.name}`}
                                    className="min-h-[36px] px-2.5 inline-flex items-center gap-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                    Editar
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteCategoryId(cat.id)}
                                    aria-label={`Excluir categoria ${cat.name}`}
                                    className="min-h-[36px] px-2.5 inline-flex items-center gap-1 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    Excluir
                                  </button>
                                </>
                              )}
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {catalogTab === 'units' && (
          <div className="space-y-3">
            {canEditCatalogs && onCreateCustomUnit && (
              <form onSubmit={handleCreateUnitSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <input
                  type="text"
                  required
                  maxLength={BLUEPRINT_LIMITS.PRODUCT_UNIT_MAX}
                  value={newUnitCode}
                  onChange={(e) => setNewUnitCode(e.target.value)}
                  placeholder="Sigla (ex.: dz, bdj)"
                  className="sm:col-span-4 min-h-[42px] sm:min-h-0 px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
                <input
                  type="text"
                  maxLength={40}
                  value={newUnitLabel}
                  onChange={(e) => setNewUnitLabel(e.target.value)}
                  placeholder="Descrição (ex.: Dúzia, Bandeja)"
                  className="sm:col-span-5 min-h-[42px] sm:min-h-0 px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
                <button
                  type="submit"
                  disabled={savingUnit}
                  className="sm:col-span-3 min-h-[42px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg disabled:opacity-60 whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Adicionar Unidade
                </button>
              </form>
            )}

            {customUnits.length === 0 ? (
              <div className="border border-dashed border-slate-200 rounded-lg p-4 text-xs text-slate-500 text-center">
                Nenhuma unidade cadastrada no banco ainda. Use &quot;Importar padrões para o banco&quot; para cadastrar as unidades básicas (un, kit, kg, g, ml, lt, cx, pct, m, par) ou adicione uma acima.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                {customUnits.map((unit) => {
                  const codeLower = unit.code.trim().toLowerCase();
                  const usageCount =
                    products.filter((p) => p.unit.trim().toLowerCase() === codeLower).length +
                    ingredients.filter((i) => i.unit.trim().toLowerCase() === codeLower).length +
                    recipeItems.filter((r) => r.unit.trim().toLowerCase() === codeLower).length;
                  const isEditingThis = editingUnitId === unit.id;
                  const isDeletingThis = confirmDeleteUnitId === unit.id;
                  return (
                    <div
                      key={unit.id}
                      className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-sm"
                    >
                      {isEditingThis ? (
                        <div className="flex-1 grid grid-cols-1 sm:grid-cols-12 gap-2">
                          <input
                            type="text"
                            required
                            maxLength={BLUEPRINT_LIMITS.PRODUCT_UNIT_MAX}
                            value={editUnitCode}
                            onChange={(e) => setEditUnitCode(e.target.value)}
                            className="sm:col-span-4 px-2.5 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg"
                          />
                          <input
                            type="text"
                            maxLength={40}
                            value={editUnitLabel}
                            onChange={(e) => setEditUnitLabel(e.target.value)}
                            className="sm:col-span-5 px-2.5 py-1.5 text-sm bg-white border border-slate-300 rounded-lg"
                          />
                          <div className="sm:col-span-3 flex items-center gap-1.5 justify-end">
                            <button
                              type="button"
                              disabled={savingUnit}
                              onClick={() => void handleSaveUnitEdit(unit.id)}
                              className="min-h-[36px] px-3 text-xs font-medium text-white bg-slate-900 rounded-lg"
                            >
                              Salvar
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingUnitId(null)}
                              className="min-h-[36px] px-3 text-xs text-slate-700 bg-slate-100 rounded-lg"
                            >
                              Cancelar
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="min-w-0">
                            <p className="font-medium text-slate-900">
                              {unit.label}{' '}
                              <span className="font-mono text-xs text-slate-500">({unit.code})</span>
                            </p>
                            <p className="text-xs text-slate-500">
                              {usageCount} {usageCount === 1 ? 'registro vinculado' : 'registros vinculados'}
                            </p>
                          </div>
                          {canEditCatalogs && (
                            <div className="flex items-center gap-1.5 shrink-0">
                              {isDeletingThis ? (
                                <>
                                  <button
                                    type="button"
                                    disabled={savingUnit}
                                    onClick={() => void handleDeleteUnitConfirm(unit.id)}
                                    className="min-h-[36px] px-3 text-xs font-medium text-white bg-red-700 rounded-lg"
                                  >
                                    Confirmar
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteUnitId(null)}
                                    className="min-h-[36px] px-3 text-xs text-slate-700 bg-slate-100 rounded-lg"
                                  >
                                    Cancelar
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setCatalogFeedback(null);
                                      setEditingUnitId(unit.id);
                                      setEditUnitCode(unit.code);
                                      setEditUnitLabel(unit.label);
                                    }}
                                    aria-label={`Editar unidade ${unit.code}`}
                                    className="min-h-[36px] px-2.5 inline-flex items-center gap-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                    Editar
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteUnitId(unit.id)}
                                    aria-label={`Excluir unidade ${unit.code}`}
                                    className="min-h-[36px] px-2.5 inline-flex items-center gap-1 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    Excluir
                                  </button>
                                </>
                              )}
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {catalogTab === 'paymentMethods' && (
          <div className="space-y-3">
            {canEditCatalogs && onCreatePaymentMethod && (
              <form onSubmit={handleCreatePmSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                <input
                  type="text"
                  required
                  maxLength={BLUEPRINT_LIMITS.PAYMENT_METHOD_LABEL_MAX}
                  value={newPmLabel}
                  onChange={(e) => setNewPmLabel(e.target.value)}
                  placeholder="Nome exibido (ex.: Cartão de Débito)"
                  className="sm:col-span-5 min-h-[42px] sm:min-h-0 px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
                <input
                  type="text"
                  maxLength={BLUEPRINT_LIMITS.PAYMENT_METHOD_CODE_MAX}
                  value={newPmCode}
                  onChange={(e) => setNewPmCode(e.target.value)}
                  placeholder="Código (auto se vazio)"
                  className="sm:col-span-3 min-h-[42px] sm:min-h-0 px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
                <label className="sm:col-span-2 flex items-center gap-2 text-xs text-slate-700 cursor-pointer px-1">
                  <input
                    type="checkbox"
                    checked={newPmActive}
                    onChange={(e) => setNewPmActive(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-slate-900"
                  />
                  Ativa
                </label>
                <button
                  type="submit"
                  disabled={savingPm}
                  className="sm:col-span-2 min-h-[42px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg disabled:opacity-60 whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Adicionar
                </button>
              </form>
            )}

            {paymentMethods.length === 0 ? (
              <div className="border border-dashed border-slate-200 rounded-lg p-4 text-xs text-slate-500 text-center">
                Nenhuma forma de pagamento salva no banco ainda. Clique em "Importar padrões para o banco" ou cadastre acima.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                {paymentMethods.map((pm) => {
                  const usedPaymentsCount = payments.filter(
                    (pay) => pay.method.trim().toLowerCase() === pm.code.trim().toLowerCase()
                  ).length;
                  const isEditingThis = editingPmId === pm.id;
                  const isDeletingThis = confirmDeletePmId === pm.id;
                  return (
                    <div
                      key={pm.id}
                      className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-sm"
                    >
                      {isEditingThis ? (
                        <div className="flex-1 grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                          <input
                            type="text"
                            required
                            maxLength={BLUEPRINT_LIMITS.PAYMENT_METHOD_LABEL_MAX}
                            value={editPmLabel}
                            onChange={(e) => setEditPmLabel(e.target.value)}
                            className="sm:col-span-4 px-2.5 py-1.5 text-sm bg-white border border-slate-300 rounded-lg"
                          />
                          <input
                            type="text"
                            disabled={usedPaymentsCount > 0}
                            maxLength={BLUEPRINT_LIMITS.PAYMENT_METHOD_CODE_MAX}
                            value={editPmCode}
                            onChange={(e) => setEditPmCode(e.target.value)}
                            title={
                              usedPaymentsCount > 0
                                ? 'Código bloqueado porque há pagamentos históricos vinculados'
                                : 'Código identificador'
                            }
                            className="sm:col-span-3 px-2.5 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg disabled:bg-slate-50 disabled:text-slate-500"
                          />
                          <label className="sm:col-span-2 flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={editPmActive}
                              onChange={(e) => setEditPmActive(e.target.checked)}
                              className="w-4 h-4 rounded border-slate-300 text-slate-900"
                            />
                            Ativa
                          </label>
                          <div className="sm:col-span-3 flex items-center gap-1.5 justify-end">
                            <button
                              type="button"
                              disabled={savingPm}
                              onClick={() => void handleSavePmEdit(pm.id)}
                              className="min-h-[36px] px-3 text-xs font-medium text-white bg-slate-900 rounded-lg"
                            >
                              Salvar
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingPmId(null)}
                              className="min-h-[36px] px-3 text-xs text-slate-700 bg-slate-100 rounded-lg"
                            >
                              Cancelar
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="min-w-0">
                            <p className="font-medium text-slate-900">
                              {pm.label}{' '}
                              <span className="font-mono text-xs text-slate-500">({pm.code})</span>{' '}
                              <span
                                className={`text-xs font-medium ${
                                  pm.active ? 'text-emerald-700' : 'text-slate-400'
                                }`}
                              >
                                · {pm.active ? 'Ativa' : 'Inativa'}
                              </span>
                            </p>
                            <p className="text-xs text-slate-500">
                              {usedPaymentsCount}{' '}
                              {usedPaymentsCount === 1 ? 'pagamento registrado' : 'pagamentos registrados'}
                            </p>
                          </div>
                          {canEditCatalogs && (
                            <div className="flex items-center gap-1.5 shrink-0">
                              {isDeletingThis ? (
                                <>
                                  <button
                                    type="button"
                                    disabled={savingPm}
                                    onClick={() => void handleDeletePmConfirm(pm.id)}
                                    className="min-h-[36px] px-3 text-xs font-medium text-white bg-red-700 rounded-lg"
                                  >
                                    Confirmar
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeletePmId(null)}
                                    className="min-h-[36px] px-3 text-xs text-slate-700 bg-slate-100 rounded-lg"
                                  >
                                    Cancelar
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setCatalogFeedback(null);
                                      setEditingPmId(pm.id);
                                      setEditPmLabel(pm.label);
                                      setEditPmCode(pm.code);
                                      setEditPmActive(pm.active);
                                    }}
                                    aria-label={`Editar forma de pagamento ${pm.label}`}
                                    className="min-h-[36px] px-2.5 inline-flex items-center gap-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                    Editar
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeletePmId(pm.id)}
                                    aria-label={`Excluir forma de pagamento ${pm.label}`}
                                    className="min-h-[36px] px-2.5 inline-flex items-center gap-1 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    Excluir
                                  </button>
                                </>
                              )}
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Database Backup (CSV or SQL) & Large History Sync */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Database className="w-4 h-4 text-slate-700" />
              <h2 className="text-base font-semibold text-slate-900">Backup do Banco de Dados</h2>
            </div>
            <p className="text-xs text-slate-500">
              Exporte todo o histórico carregado da empresa ativa (empresa, produtos, clientes, vendas, itens e pagamentos) em CSV ou SQL.
            </p>
            <p className="text-xs font-mono text-slate-600 pt-0.5">
              {customers.length} {customers.length === 1 ? 'cliente' : 'clientes'} · {products.length}{' '}
              {products.length === 1 ? 'produto' : 'produtos'} · {ingredients.length}{' '}
              {ingredients.length === 1 ? 'ingrediente' : 'ingredientes'} · {sales.length}{' '}
              {sales.length === 1 ? 'venda' : 'vendas'} · {saleItems.length}{' '}
              {saleItems.length === 1 ? 'item' : 'itens'} · {payments.length}{' '}
              {payments.length === 1 ? 'pagamento' : 'pagamentos'}
            </p>
            {hasLargeHistory && (
              <p className="text-xs text-slate-500">
                Modo de histórico grande ativo (paginação automática sem limite de 500 registros).
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={syncingHistory}
              onClick={() => {
                setBackupFeedback(null);
                void onRefreshHistory()
                  .then(() => {
                    setBackupFeedback({ type: 'success', text: 'Histórico completo sincronizado com a nuvem.' });
                  })
                  .catch((err) => {
                    setBackupFeedback({
                      type: 'error',
                      text: err instanceof Error ? err.message : 'Erro ao atualizar histórico.',
                    });
                  });
              }}
              className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-2 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap disabled:opacity-60"
            >
              <RefreshCw className={`w-4 h-4 ${syncingHistory ? 'animate-spin' : ''}`} />
              {syncingHistory ? 'Sincronizando...' : 'Atualizar histórico'}
            </button>
            <button
              type="button"
              onClick={handleExportDatabaseCsv}
              className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              Exportar CSV
            </button>
            <button
              type="button"
              onClick={handleExportDatabaseSql}
              className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              Exportar SQL
            </button>
          </div>
        </div>

        {backupFeedback && (
          <div
            className={`p-3 text-xs font-medium rounded-lg border ${
              backupFeedback.type === 'error'
                ? 'text-red-800 bg-red-50 border-red-200'
                : 'text-emerald-800 bg-emerald-50 border-emerald-200'
            }`}
          >
            {backupFeedback.text}
          </div>
        )}
      </div>
        </>
      )}

      {/* Application & Permission Error Log */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-slate-700 shrink-0" />
              <h2 className="text-base font-semibold text-slate-900">
                Log de Erros ({mergedErrorLogs.length})
              </h2>
            </div>
            <p className="text-xs text-slate-500">
              {canManageCloudLogs && activeWorkspace
                ? 'Registra falhas de permissão, rede e execução da equipe na empresa ativa e neste dispositivo.'
                : 'Registra falhas de permissão, rede e execução ocorridas neste dispositivo.'}{' '}
              <span className="font-mono text-slate-600">Build: {currentBuildId}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={filteredErrorLogs.length === 0}
              onClick={() => void handleCopyErrorLogs()}
              className="min-h-[40px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
            >
              {copiedErrorLog ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-700" />
                  Copiado
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copiar log
                </>
              )}
            </button>
            <button
              type="button"
              disabled={clearingErrorLogs || mergedErrorLogs.length === 0}
              onClick={() => void handleClearErrorLogs()}
              className="min-h-[40px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {clearingErrorLogs ? 'Limpando...' : 'Limpar log'}
            </button>
          </div>
        </div>

        {errorLogFeedback && (
          <p className="text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
            {errorLogFeedback}
          </p>
        )}

        {mergedErrorLogs.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <div className="sm:col-span-8 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={errorSearch}
                onChange={(e) => setErrorSearch(e.target.value)}
                placeholder="Buscar por mensagem, caminho ou usuário..."
                className="w-full min-h-[40px] pl-9 pr-3 py-1.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
            <div className="sm:col-span-4">
              <select
                value={errorSourceFilter}
                onChange={(e) => setErrorSourceFilter(e.target.value as 'all' | AppErrorSource)}
                className="w-full min-h-[40px] px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
              >
                <option value="all">Todas as origens</option>
                <option value="firestore">Banco de dados</option>
                <option value="runtime">Execução</option>
                <option value="promise">Assíncrono</option>
                <option value="boundary">Interface</option>
                <option value="action">Operação</option>
              </select>
            </div>
          </div>
        )}

        {filteredErrorLogs.length === 0 ? (
          <div className="border border-dashed border-slate-200 rounded-lg p-5 text-center text-xs text-slate-500">
            {mergedErrorLogs.length === 0
              ? 'Nenhum erro registrado recentemente.'
              : 'Nenhum erro encontrado para os filtros selecionados.'}
          </div>
        ) : (
          <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg max-h-[420px] overflow-y-auto">
            {filteredErrorLogs.map((entry) => {
              const isExpanded = Boolean(expandedErrorIds[entry.id]);
              return (
                <div key={entry.id} className="p-3.5 space-y-1.5 border-l-2 border-l-red-500">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      <span className="font-semibold text-slate-800">{SOURCE_LABELS[entry.source] ?? entry.source}</span>
                      {entry.operation && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono text-slate-700">{entry.operation}</span>
                        </>
                      )}
                      {entry.userEmail && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono truncate">{entry.userEmail}</span>
                        </>
                      )}
                    </div>
                    <span className="font-mono shrink-0">
                      {new Date(entry.createdAtMs).toLocaleString('pt-BR')}
                    </span>
                  </div>

                  <p className="text-sm font-medium text-slate-900 break-words">{entry.message}</p>

                  {entry.path && (
                    <p className="font-mono text-xs text-slate-600 break-all">Caminho: {entry.path}</p>
                  )}

                  {(entry.details || entry.buildId) && (
                    <div className="pt-1 flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] text-slate-400">
                        {entry.origin === 'cloud' ? 'Nuvem' : 'Local'} · Build {entry.buildId || 'dev'}
                      </span>
                      {entry.details && (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedErrorIds((prev) => ({
                              ...prev,
                              [entry.id]: !prev[entry.id],
                            }))
                          }
                          className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-slate-900"
                        >
                          {isExpanded ? (
                            <>
                              <ChevronUp className="w-3.5 h-3.5" />
                              Ocultar detalhes
                            </>
                          ) : (
                            <>
                              <ChevronDown className="w-3.5 h-3.5" />
                              Ver detalhes
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  )}

                  {isExpanded && entry.details && (
                    <pre className="mt-2 p-2.5 bg-slate-50 border border-slate-200 rounded text-[11px] font-mono text-slate-700 whitespace-pre-wrap break-all overflow-x-auto">
                      {entry.details}
                    </pre>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Explicit Confirmation Dialog Before Sending Email via Gmail */}
      {emailModalInvite && emailDraftPreview && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/50">
          <div className="bg-white border border-slate-200 rounded-t-2xl sm:rounded-xl w-full max-w-lg p-5 sm:p-6 space-y-4 max-h-[92dvh] overflow-y-auto pb-safe">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">Confirmar envio de e-mail via Gmail</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  O convite já está ativo no sistema. Confirme abaixo se deseja disparar o e-mail usando sua conta Gmail.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEmailModalInvite(null)}
                aria-label="Fechar"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {emailSendError && (
              <div className="p-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg">
                {emailSendError}
              </div>
            )}

            <div className="border border-slate-200 rounded-lg bg-slate-50 p-4 space-y-2 text-xs">
              <div>
                <span className="text-slate-500">Para: </span>
                <span className="font-mono font-medium text-slate-900">{emailDraftPreview.to}</span>
              </div>
              <div>
                <span className="text-slate-500">Assunto: </span>
                <span className="font-medium text-slate-900">{emailDraftPreview.subject}</span>
              </div>
              <pre className="pt-2 border-t border-slate-200 text-xs text-slate-700 whitespace-pre-wrap font-sans leading-relaxed">
                {emailDraftPreview.body}
              </pre>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <button
                type="button"
                onClick={() => void handleCopyInviteMessage(emailModalInvite)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg"
              >
                {copiedInviteId === emailModalInvite.id ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-700" />
                    Texto e link copiados
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copiar link e texto
                  </>
                )}
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={sendingEmail}
                  onClick={() => setEmailModalInvite(null)}
                  className="px-3.5 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                >
                  Agora não
                </button>
                <button
                  type="button"
                  disabled={sendingEmail}
                  onClick={() => void handleConfirmSendGmail()}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg disabled:opacity-60 whitespace-nowrap"
                >
                  <Send className="w-4 h-4" />
                  {sendingEmail
                    ? 'Enviando...'
                    : hasGmailAccess
                      ? 'Confirmar e Enviar'
                      : 'Conectar Gmail e Enviar'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
