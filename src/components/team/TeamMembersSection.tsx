import { TeamMembersDesktopTable } from '@/src/components/team/TeamMembersDesktopTable';
import {
  TeamMembersMobileList,
  type TeamMembersListProps,
} from '@/src/components/team/TeamMembersMobileList';

interface TeamMembersSectionProps extends TeamMembersListProps {
  memberActionError: string | null;
}

/** Container responsivo que exibe membros com acesso e erros de ação sobre permissões. */
export function TeamMembersSection({ memberActionError, ...listProps }: TeamMembersSectionProps) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-200">
        <h2 className="text-base font-semibold text-slate-900">Membros com acesso ({listProps.members.length})</h2>
      </div>

      {memberActionError && (
        <div className="mx-5 mt-4 p-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg">
          {memberActionError}
        </div>
      )}

      <TeamMembersMobileList {...listProps} />
      <TeamMembersDesktopTable {...listProps} />
    </div>
  );
}
