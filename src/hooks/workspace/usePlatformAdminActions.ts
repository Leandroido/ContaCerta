import {
  createPlatformAdminRecord,
  deletePlatformAdminRecord,
  updatePlatformAdminRecord,
} from '@/src/services/workspaceService';
import type { PlatformAdmin, PlatformAdminInput } from '@/src/types/ledger';

/** Encapsula operações de criação, edição e remoção de administradores Master delegados. */
export function usePlatformAdminActions(
  uid: string | null,
  isBaseMaster: boolean,
  platformAdmins: PlatformAdmin[]
) {
  async function createPlatformAdmin(input: PlatformAdminInput): Promise<void> {
    if (!uid || !isBaseMaster) {
      throw new Error('Apenas o usuário Master principal pode cadastrar administradores Master no banco.');
    }
    await createPlatformAdminRecord(uid, input, platformAdmins);
  }

  async function updatePlatformAdmin(adminId: string, input: PlatformAdminInput): Promise<void> {
    if (!uid || !isBaseMaster) {
      throw new Error('Apenas o usuário Master principal pode editar administradores Master no banco.');
    }
    await updatePlatformAdminRecord(adminId, input, platformAdmins, uid);
  }

  async function deletePlatformAdmin(adminId: string): Promise<void> {
    if (!uid || !isBaseMaster) {
      throw new Error('Apenas o usuário Master principal pode excluir administradores Master no banco.');
    }
    await deletePlatformAdminRecord(adminId);
  }

  return { createPlatformAdmin, updatePlatformAdmin, deletePlatformAdmin };
}
