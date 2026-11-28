import { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Plus, Search, UserCheck, UserMinus, UserPlus, Users } from 'lucide-react';
import { departmentsApi, teamsApi, usersApi } from '../../api/services';
import { getErrorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import type { DepartmentOut, TeamOut, UserOut, UserRole } from '../../types/api';
import { formatRole } from '../../utils/format';
import { AppLayout } from '../../components/layout/AppLayout';
import { AlertBanner, Card, EmptyState, Skeleton } from '../../components/ui/Primitives';
import { Modal } from '../../components/ui/Modal';

export function OrganizationPage() {
  const { user } = useAuth();
  const isManager = user?.role === 'manager';

  const location = useLocation();
  const isUsersRoute = location.pathname.includes('/users');
  const [tab, setTab] = useState<'teams' | 'users'>(isUsersRoute ? 'users' : 'teams');
  const [departments, setDepartments] = useState<DepartmentOut[]>([]);
  const [teams, setTeams] = useState<TeamOut[]>([]);
  const [users, setUsers] = useState<UserOut[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // User modal
  const [userModal, setUserModal] = useState(false);
  const [userFullName, setUserFullName] = useState('');
  const [userEmail, setUserEmail] = useState('');
  const [userPassword, setUserPassword] = useState('');
  const [userRole, setUserRole] = useState<UserRole>('employee');
  const [userSearch, setUserSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [submittingUser, setSubmittingUser] = useState(false);

  // Team modal
  const [teamModal, setTeamModal] = useState(false);
  const [teamName, setTeamName] = useState('');
  const [teamLeaderId, setTeamLeaderId] = useState('');
  const [teamDesc, setTeamDesc] = useState('');

  // Manage team members modal
  const [memberTeam, setMemberTeam] = useState<TeamOut | null>(null);
  const [selectedUserIds, setSelectedUserIds] = useState<number[]>([]);
  const [removeUserId, setRemoveUserId] = useState('');

  const loadAll = async () => {
    setLoading(true);
    try {
      const [depts, tms] = await Promise.all([departmentsApi.list(), teamsApi.list()]);
      setDepartments(depts);
      setTeams(tms);
      if (isManager) {
        const usr = await usersApi.list();
        setUsers(usr);
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load organization structure'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [isManager]);

  const userMap = useMemo(() => new Map(users.map((u) => [u.id, u.full_name])), [users]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      const matchSearch =
        !q ||
        u.full_name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q);
      const matchRole = roleFilter === 'all' || u.role === roleFilter;
      return matchSearch && matchRole;
    });
  }, [users, userSearch, roleFilter]);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userFullName.trim() || !userEmail.trim() || !userPassword) {
      setError('Full name, email, and password are required.');
      return;
    }
    setSubmittingUser(true);
    setError(null);
    try {
      const created = await usersApi.create({
        full_name: userFullName.trim(),
        email: userEmail.trim().toLowerCase(),
        password: userPassword,
        role: userRole,
        department_id: departments[0]?.id || null,
        is_active: true,
      });
      setUsers((prev) => [created, ...prev]);
      setUserModal(false);
      setUserFullName('');
      setUserEmail('');
      setUserPassword('');
      setUserRole('employee');
      setSuccess(`Employee "${created.full_name}" created successfully as ${formatRole(created.role)}.`);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to create user'));
    } finally {
      setSubmittingUser(false);
    }
  };

  const handleCreateTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const deptId = departments[0]?.id || 1;
      const created = await teamsApi.create({
        name: teamName.trim(),
        department_id: deptId,
        leader_id: teamLeaderId ? Number(teamLeaderId) : null,
        description: teamDesc.trim() || undefined,
      });
      setTeams((prev) => [...prev, created]);
      setTeamModal(false);
      setTeamName('');
      setTeamDesc('');
      setTeamLeaderId('');
      setSuccess(`Team "${created.name}" created successfully.`);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to create team'));
    }
  };

  const handleAddMembers = async () => {
    if (!memberTeam || selectedUserIds.length === 0) return;
    try {
      const res = await teamsApi.addMembers(memberTeam.id, selectedUserIds);
      setSuccess(`Added ${res.added.length} member(s) to ${memberTeam.name}.`);
      setSelectedUserIds([]);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to add team members'));
    }
  };

  const handleRemoveMember = async () => {
    if (!memberTeam || !removeUserId) return;
    try {
      await teamsApi.removeMember(memberTeam.id, Number(removeUserId));
      setSuccess(`Removed user #${removeUserId} from ${memberTeam.name}.`);
      setRemoveUserId('');
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to remove member'));
    }
  };

  const handleRoleChange = async (userId: number, role: UserRole) => {
    try {
      const updated = await usersApi.updateRole(userId, role);
      setUsers((prev) => prev.map((u) => (u.id === userId ? updated : u)));
      setSuccess(`Updated ${updated.full_name} to ${formatRole(role)}.`);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to update role'));
    }
  };

  const handleToggleActive = async (target: UserOut) => {
    try {
      const updated = await usersApi.setActive(target.id, !target.is_active);
      setUsers((prev) => prev.map((u) => (u.id === target.id ? updated : u)));
      setSuccess(`${updated.full_name} is now ${updated.is_active ? 'active' : 'deactivated'}.`);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to update account status'));
    }
  };

  return (
    <AppLayout
      title={isManager ? 'Teams & Users' : 'My Teams'}
      subtitle={
        isManager
          ? 'Manage teams, assign team leadership, organize memberships, and create user accounts with RBAC roles.'
          : 'Teams assigned to your leadership.'
      }
      breadcrumbs={[{ label: isManager ? 'Teams & Users' : 'My Teams' }]}
      actions={
        isManager && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setUserFullName('');
                setUserEmail('');
                setUserPassword('');
                setUserRole('employee');
                setUserModal(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 shadow-sm transition"
            >
              <UserPlus className="h-4 w-4" />
              Add Employee
            </button>
            <button
              type="button"
              onClick={() => {
                setTeamName('');
                setTeamLeaderId('');
                setTeamDesc('');
                setTeamModal(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#172554] dark:bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1e3a8a] dark:hover:bg-blue-700 transition"
            >
              <Plus className="h-4 w-4" />
              New Team
            </button>
          </div>
        )
      }
    >
      <div className="space-y-5">
        {error && <AlertBanner type="error" message={error} onClose={() => setError(null)} />}
        {success && <AlertBanner type="success" message={success} onClose={() => setSuccess(null)} />}

        {isManager && (
          <div className="flex gap-2 border-b border-[#E5E7EB] dark:border-[#1E293B] pb-3">
            {[
              { id: 'teams', label: `Teams (${teams.length})`, icon: Users },
              { id: 'users', label: `Users & Roles (${users.length})`, icon: UserCheck },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as typeof tab)}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                  tab === t.id
                    ? 'bg-[#172554] dark:bg-blue-600 text-white'
                    : 'bg-white dark:bg-[#131B2E] text-[#6B7280] dark:text-[#E2E8F0] border border-[#E5E7EB] dark:border-[#1E293B] hover:text-[#111827] dark:hover:text-white'
                }`}
              >
                <t.icon className="h-4 w-4" />
                {t.label}
              </button>
            ))}
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {[1, 2].map((i) => (
              <Card key={i}>
                <Skeleton className="h-5 w-40" />
                <Skeleton className="mt-3 h-10 w-full" />
              </Card>
            ))}
          </div>
        ) : tab === 'teams' ? (
          teams.length === 0 ? (
            <EmptyState
              icon={<Users className="h-6 w-6" />}
              title="No teams found"
              description="Teams will appear here once created and assigned."
              action={
                isManager && (
                  <button
                    type="button"
                    onClick={() => setTeamModal(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#172554] dark:bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white"
                  >
                    <Plus className="h-4 w-4" /> Create First Team
                  </button>
                )
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {teams.map((t) => (
                <Card key={t.id} className="flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-[#6B7280]">TEAM-{t.id}</span>
                      <span className="rounded-full bg-blue-50 dark:bg-blue-900/30 px-2.5 py-0.5 text-[11px] font-medium text-blue-700 dark:text-blue-300">
                        Active Team
                      </span>
                    </div>
                    <h3 className="mt-1.5 text-base font-bold text-[#111827] dark:text-white">{t.name}</h3>
                    <p className="mt-1 text-xs text-[#6B7280]">{t.description || 'No description provided.'}</p>
                    <div className="mt-3 flex items-center gap-1.5 text-xs text-[#374151]">
                      <span className="text-[#6B7280]">Leader:</span>
                      <strong className="text-[#111827] dark:text-white">
                        {t.leader_id ? userMap.get(t.leader_id) || `User #${t.leader_id}` : 'Unassigned'}
                      </strong>
                    </div>
                  </div>
                  {isManager && (
                    <div className="mt-4 border-t border-[#E5E7EB] dark:border-[#1E293B] pt-3 flex justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          setMemberTeam(t);
                          setSelectedUserIds([]);
                          setRemoveUserId('');
                        }}
                        className="rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#0B1120] px-3 py-1.5 text-xs font-semibold text-[#111827] dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800 transition"
                      >
                        Manage Members
                      </button>
                    </div>
                  )}
                </Card>
              ))}
            </div>
          )
        ) : (
          /* Users & Roles Tab */
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
              <div className="flex flex-1 items-center gap-3 max-w-lg">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Search users by name or email..."
                    className="h-9 w-full rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#0B1120] pl-9 pr-3 text-xs text-[#111827] dark:text-white placeholder-[#6B7280] focus:border-[#2563EB] focus:outline-none"
                  />
                </div>
                <select
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value)}
                  className="h-9 rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#0B1120] px-3 text-xs font-semibold text-[#111827] dark:text-white focus:border-[#2563EB] focus:outline-none"
                >
                  <option value="all">All Roles</option>
                  <option value="manager">Managers</option>
                  <option value="team_leader">Team Leaders</option>
                  <option value="employee">Employees</option>
                </select>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs text-[#6B7280]">
                  Showing <strong>{filteredUsers.length}</strong> of {users.length} users
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setUserFullName('');
                    setUserEmail('');
                    setUserPassword('');
                    setUserRole('employee');
                    setUserModal(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 shadow-sm transition"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Add Employee
                </button>
              </div>
            </div>

            <Card padding="p-0" className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#F7F8FA] dark:bg-[#0B1120] text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
                    <tr>
                      <th className="px-5 py-3">User</th>
                      <th className="px-4 py-3">Email</th>
                      <th className="px-4 py-3">Role</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-5 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB] dark:divide-[#1E293B]">
                    {filteredUsers.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-5 py-8 text-center text-xs text-[#6B7280]">
                          No users found matching your search.
                        </td>
                      </tr>
                    ) : (
                      filteredUsers.map((u) => (
                        <tr key={u.id} className="hover:bg-[#F7F8FA]/60 dark:hover:bg-[#1E293B]/60 transition">
                          <td className="px-5 py-3 font-semibold text-[#111827] dark:text-white">
                            <div className="flex items-center gap-2">
                              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#172554] dark:bg-blue-600 text-[10px] font-bold text-white shrink-0">
                                {u.full_name ? u.full_name.charAt(0).toUpperCase() : 'U'}
                              </div>
                              <div>
                                <p className="leading-tight">{u.full_name}</p>
                                <p className="text-[10px] font-normal text-[#6B7280]">#{u.id}</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-xs text-[#6B7280]">{u.email}</td>
                          <td className="px-4 py-3">
                            <select
                              value={u.role}
                              onChange={(e) => handleRoleChange(u.id, e.target.value as UserRole)}
                              className="h-8 rounded-lg border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#0B1120] px-2 text-xs font-semibold text-[#111827] dark:text-white focus:outline-none"
                            >
                              <option value="employee">Employee</option>
                              <option value="team_leader">Team Leader</option>
                              <option value="manager">Manager</option>
                            </select>
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                u.is_active
                                  ? 'bg-green-50 dark:bg-green-900/30 text-[#16A34A] dark:text-green-300'
                                  : 'bg-slate-100 dark:bg-slate-800 text-[#6B7280] dark:text-slate-400'
                              }`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${
                                  u.is_active ? 'bg-[#16A34A]' : 'bg-slate-400'
                                }`}
                              />
                              {u.is_active ? 'Active' : 'Inactive'}
                            </span>
                          </td>
                          <td className="px-5 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => handleToggleActive(u)}
                              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                                u.is_active
                                  ? 'border border-[#E5E7EB] dark:border-[#1E293B] text-[#6B7280] hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-[#DC2626]'
                                  : 'border border-green-200 dark:border-green-800 bg-green-50 dark:bg-green-900/20 text-[#16A34A] hover:bg-green-100'
                              }`}
                            >
                              {u.is_active ? 'Deactivate' : 'Reactivate'}
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
        )}
      </div>

      {/* Add Employee / User Modal */}
      <Modal
        open={userModal}
        onClose={() => setUserModal(false)}
        title="Add New Employee"
        subtitle="Create a new user account with login credentials and assigned system role."
      >
        <form onSubmit={handleCreateUser} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase text-[#374151]">
              Full Name *
            </label>
            <input
              type="text"
              required
              value={userFullName}
              onChange={(e) => setUserFullName(e.target.value)}
              placeholder="e.g. Rahul Sharma"
              className="mt-1 h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] px-3.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase text-[#374151]">
              Email Address *
            </label>
            <input
              type="email"
              required
              value={userEmail}
              onChange={(e) => setUserEmail(e.target.value)}
              placeholder="rahul@example.com"
              className="mt-1 h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] px-3.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase text-[#374151]">
              Temporary Password *
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={userPassword}
              onChange={(e) => setUserPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="mt-1 h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] px-3.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase text-[#374151]">
              Assign Role *
            </label>
            <select
              value={userRole}
              onChange={(e) => setUserRole(e.target.value as UserRole)}
              className="mt-1 h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] px-3 text-sm font-semibold"
            >
              <option value="employee">Employee</option>
              <option value="team_leader">Team Leader</option>
              <option value="manager">Manager</option>
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setUserModal(false)}
              className="rounded-xl border border-[#E5E7EB] px-4 py-2 text-sm font-medium hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submittingUser}
              className="rounded-xl bg-[#2563EB] px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {submittingUser ? 'Adding...' : 'Add Employee'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Create Team Modal */}
      <Modal open={teamModal} onClose={() => setTeamModal(false)} title="Create Team">
        <form onSubmit={handleCreateTeam} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase text-[#374151] mb-1">
              Team Name *
            </label>
            <input
              type="text"
              required
              value={teamName}
              onChange={(e) => setTeamName(e.target.value)}
              placeholder="e.g. Core Engineering Squad"
              className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] px-3.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase text-[#374151] mb-1">
              Team Leader (optional)
            </label>
            <select
              value={teamLeaderId}
              onChange={(e) => setTeamLeaderId(e.target.value)}
              className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] px-3 text-sm"
            >
              <option value="">Select Team Leader</option>
              {users
                .filter((u) => u.role === 'team_leader')
                .map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.full_name} ({l.email})
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase text-[#374151] mb-1">
              Description
            </label>
            <textarea
              rows={2}
              value={teamDesc}
              onChange={(e) => setTeamDesc(e.target.value)}
              placeholder="Team mission or responsibilities..."
              className="w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-3 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setTeamModal(false)} className="rounded-xl border border-[#E5E7EB] px-4 py-2 text-sm font-medium hover:bg-slate-50">
              Cancel
            </button>
            <button type="submit" className="rounded-xl bg-[#172554] dark:bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-[#1e3a8a]">
              Create Team
            </button>
          </div>
        </form>
      </Modal>

      {/* Manage Team Members Modal */}
      <Modal
        open={Boolean(memberTeam)}
        onClose={() => setMemberTeam(null)}
        title={`Manage Members — ${memberTeam?.name}`}
        subtitle="Add or remove employees from this team. Team leaders can only assign tasks to team members."
      >
        <div className="space-y-5">
          <div>
            <p className="text-xs font-semibold uppercase text-[#374151] mb-2">Bulk Add Users</p>
            <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto">
              {users.map((u) => {
                const active = selectedUserIds.includes(u.id);
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() =>
                      setSelectedUserIds((prev) =>
                        active ? prev.filter((x) => x !== u.id) : [...prev, u.id]
                      )
                    }
                    className={`rounded-lg border px-2.5 py-1 text-xs transition ${
                      active
                        ? 'border-[#172554] dark:border-blue-600 bg-[#172554] dark:bg-blue-600 text-white'
                        : 'border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#0B1120] text-[#6B7280] hover:text-[#111827]'
                    }`}
                  >
                    {u.full_name} ({formatRole(u.role)})
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              disabled={selectedUserIds.length === 0}
              onClick={handleAddMembers}
              className="mt-3 rounded-xl bg-[#172554] dark:bg-blue-600 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50 hover:bg-[#1e3a8a]"
            >
              Add Selected Members ({selectedUserIds.length})
            </button>
          </div>

          <div className="border-t border-[#E5E7EB] dark:border-[#1E293B] pt-4">
            <p className="text-xs font-semibold uppercase text-[#374151] mb-2">Remove Member</p>
            <div className="flex gap-2">
              <select
                value={removeUserId}
                onChange={(e) => setRemoveUserId(e.target.value)}
                className="h-9 flex-1 rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1120] px-3 text-xs"
              >
                <option value="">Select user to remove...</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.full_name} ({u.email})
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={!removeUserId}
                onClick={handleRemoveMember}
                className="inline-flex items-center gap-1 rounded-xl border border-red-200 px-3 py-1.5 text-xs font-semibold text-[#DC2626] hover:bg-red-50 disabled:opacity-50"
              >
                <UserMinus className="h-3.5 w-3.5" />
                Remove
              </button>
            </div>
          </div>
        </div>
      </Modal>
    </AppLayout>
  );
}
