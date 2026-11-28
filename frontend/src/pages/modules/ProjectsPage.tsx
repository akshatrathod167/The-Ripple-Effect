import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { BarChart3, Calendar, Edit2, FolderKanban, Plus, Trash2 } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { departmentsApi, projectsApi, reportsApi, usersApi } from '../../api/services';
import { getErrorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import type {
  DepartmentOut,
  ProjectOut,
  ProjectReport,
  ProjectStatus,
  UserOut,
} from '../../types/api';
import { formatDate, formatStatusLabel } from '../../utils/format';
import { AppLayout } from '../../components/layout/AppLayout';
import { AlertBanner, Card, EmptyState, Skeleton } from '../../components/ui/Primitives';
import { ConfirmDialog, Modal } from '../../components/ui/Modal';
import { StatusBadge } from '../../components/ui/StatusBadge';

interface ProjectFormValues {
  title: string;
  description: string;
  status: ProjectStatus;
  start_date: string;
  end_date: string;
}

const PROJECT_STATUSES: ProjectStatus[] = ['draft', 'active', 'on_hold', 'completed', 'cancelled'];

export function ProjectsPage() {
  const { user } = useAuth();
  const isManager = user?.role === 'manager';

  const [projects, setProjects] = useState<ProjectOut[]>([]);
  const [departments, setDepartments] = useState<DepartmentOut[]>([]);
  const [leaders, setLeaders] = useState<UserOut[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ProjectOut | null>(null);
  const [selectedDeptIds, setSelectedDeptIds] = useState<number[]>([]);
  const [selectedLeaderIds, setSelectedLeaderIds] = useState<number[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<ProjectOut | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [reportModal, setReportModal] = useState<ProjectReport | null>(null);
  const [reportLoading, setReportLoading] = useState(false);

  const form = useForm<ProjectFormValues>({
    defaultValues: { title: '', description: '', status: 'draft', start_date: '', end_date: '' },
  });

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [proj, depts] = await Promise.all([projectsApi.list(), departmentsApi.list()]);
      setProjects(proj);
      setDepartments(depts);
      if (isManager) {
        const allUsers = await usersApi.list();
        setLeaders(allUsers.filter((u) => u.role === 'team_leader' && u.is_active));
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load projects'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [isManager]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((p) => {
      const matchesStatus = statusFilter === 'all' || p.status === statusFilter;
      const matchesQuery =
        !q ||
        p.title.toLowerCase().includes(q) ||
        (p.description ?? '').toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [projects, search, statusFilter]);

  const openCreate = () => {
    setEditing(null);
    setSelectedDeptIds([]);
    setSelectedLeaderIds([]);
    form.reset({ title: '', description: '', status: 'draft', start_date: '', end_date: '' });
    setModalOpen(true);
  };

  const openEdit = (p: ProjectOut) => {
    setEditing(p);
    setSelectedDeptIds([]);
    setSelectedLeaderIds([]);
    form.reset({
      title: p.title,
      description: p.description ?? '',
      status: p.status,
      start_date: p.start_date ?? '',
      end_date: p.end_date ?? '',
    });
    setModalOpen(true);
  };

  const toggleId = (id: number, list: number[], setter: (v: number[]) => void) => {
    setter(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  };

  const onSubmit = async (values: ProjectFormValues) => {
    setError(null);
    try {
      if (editing) {
        const updated = await projectsApi.update(editing.id, {
          title: values.title.trim(),
          description: values.description.trim() || undefined,
          status: values.status,
          start_date: values.start_date || null,
          end_date: values.end_date || null,
          ...(selectedDeptIds.length > 0 ? { department_ids: selectedDeptIds } : {}),
          ...(selectedLeaderIds.length > 0 ? { leader_ids: selectedLeaderIds } : {}),
        });
        setProjects((prev) => prev.map((p) => (p.id === editing.id ? updated : p)));
      } else {
        const created = await projectsApi.create({
          title: values.title.trim(),
          description: values.description.trim() || undefined,
          start_date: values.start_date || null,
          end_date: values.end_date || null,
          department_ids: selectedDeptIds,
          leader_ids: selectedLeaderIds,
        });
        setProjects((prev) => [created, ...prev]);
      }
      setModalOpen(false);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to save project'));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await projectsApi.delete(deleteTarget.id);
      setProjects((prev) => prev.filter((p) => p.id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to delete project'));
    } finally {
      setDeleting(false);
    }
  };

  const openReport = async (projectId: number) => {
    setReportLoading(true);
    try {
      const rep = await reportsApi.project(projectId);
      setReportModal(rep);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load project report'));
    } finally {
      setReportLoading(false);
    }
  };

  return (
    <AppLayout
      title="Projects"
      subtitle="Organize multi-department initiatives, assign team leaders, and track delivery milestones."
      breadcrumbs={[{ label: 'Projects' }]}
      searchQuery={search}
      onSearchChange={setSearch}
      actions={
        isManager && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#172554] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#1e3a8a]"
          >
            <Plus className="h-4 w-4" />
            New Project
          </button>
        )
      }
    >
      <div className="space-y-5">
        {error && <AlertBanner type="error" message={error} onClose={() => setError(null)} />}

        {/* Filter Chips */}
        <div className="flex flex-wrap items-center gap-2">
          {['all', ...PROJECT_STATUSES].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                statusFilter === st
                  ? 'bg-[#172554] text-white'
                  : 'border border-[#E5E7EB] bg-white text-[#6B7280] hover:text-[#111827]'
              }`}
            >
              {st === 'all' ? 'All Projects' : formatStatusLabel(st)}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <Card key={i}>
                <Skeleton className="h-5 w-40" />
                <Skeleton className="mt-3 h-12 w-full" />
                <Skeleton className="mt-4 h-4 w-28" />
              </Card>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<FolderKanban className="h-6 w-6" />}
            title="No projects found"
            description={
              isManager
                ? 'Create your first project and link departments and team leaders.'
                : 'No projects match your current filter.'
            }
            action={
              isManager && (
                <button
                  type="button"
                  onClick={openCreate}
                  className="rounded-xl bg-[#172554] px-4 py-2 text-xs font-semibold text-white"
                >
                  Create Project
                </button>
              )
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filtered.map((p) => (
              <Card key={p.id} className="flex flex-col justify-between transition hover:shadow-md">
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-[11px] font-semibold text-[#6B7280]">PRJ-{p.id}</span>
                    <StatusBadge status={p.status} />
                  </div>
                  <h3 className="mt-2 text-base font-bold text-[#111827]">{p.title}</h3>
                  <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#6B7280]">
                    {p.description || 'No description provided.'}
                  </p>
                </div>

                <div className="mt-5 border-t border-[#E5E7EB] pt-3.5">
                  <div className="flex items-center justify-between text-xs text-[#6B7280]">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" />
                      {formatDate(p.start_date)} → {formatDate(p.end_date)}
                    </span>
                  </div>

                  {isManager && (
                    <div className="mt-3 flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => openReport(p.id)}
                        disabled={reportLoading}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] px-2.5 py-1.5 text-xs font-medium text-[#111827] hover:bg-slate-50"
                      >
                        <BarChart3 className="h-3.5 w-3.5 text-[#2563EB]" />
                        Metrics
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(p)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] px-2.5 py-1.5 text-xs font-medium text-[#111827] hover:bg-slate-50"
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(p)}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-medium text-[#DC2626] hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Create/Edit Project Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Project #${editing.id}` : 'Create New Project'}
        subtitle="Configure timeline, departments, and assigned Team Leaders."
        maxWidth="max-w-xl"
      >
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-[#374151]">
              Project Title *
            </label>
            <input
              type="text"
              {...form.register('title', { required: 'Title is required' })}
              placeholder="Q3 Core Infrastructure Migration"
              className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] px-3.5 text-sm focus:border-[#2563EB] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-[#374151]">
              Description
            </label>
            <textarea
              rows={3}
              {...form.register('description')}
              placeholder="Scope, goals, and key deliverables..."
              className="mt-1.5 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-3 text-sm focus:border-[#2563EB] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {editing && (
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-[#374151]">
                  Status
                </label>
                <select
                  {...form.register('status')}
                  className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] px-3 text-sm focus:border-[#2563EB] focus:bg-white focus:outline-none"
                >
                  {PROJECT_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {formatStatusLabel(s)}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-[#374151]">
                Start Date
              </label>
              <input
                type="date"
                {...form.register('start_date')}
                className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] px-3 text-sm focus:border-[#2563EB] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-[#374151]">
                End Date
              </label>
              <input
                type="date"
                {...form.register('end_date')}
                className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] px-3 text-sm focus:border-[#2563EB] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-[#374151]">
              Departments {editing ? '(select to replace)' : ''}
            </label>
            {departments.length === 0 ? (
              <p className="mt-1 text-xs text-[#6B7280]">No departments created yet.</p>
            ) : (
              <div className="mt-1.5 flex flex-wrap gap-2">
                {departments.map((d) => {
                  const active = selectedDeptIds.includes(d.id);
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => toggleId(d.id, selectedDeptIds, setSelectedDeptIds)}
                      className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                        active
                          ? 'border-[#172554] bg-[#172554] text-white'
                          : 'border-[#E5E7EB] bg-white text-[#6B7280] hover:text-[#111827]'
                      }`}
                    >
                      {d.name}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-[#374151]">
              Team Leaders {editing ? '(select to replace)' : ''}
            </label>
            {leaders.length === 0 ? (
              <p className="mt-1 text-xs text-[#6B7280]">
                No users with role Team Leader found. Promote users in Departments & Teams.
              </p>
            ) : (
              <div className="mt-1.5 flex flex-wrap gap-2">
                {leaders.map((l) => {
                  const active = selectedLeaderIds.includes(l.id);
                  return (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => toggleId(l.id, selectedLeaderIds, setSelectedLeaderIds)}
                      className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                        active
                          ? 'border-[#2563EB] bg-[#2563EB] text-white'
                          : 'border-[#E5E7EB] bg-white text-[#6B7280] hover:text-[#111827]'
                      }`}
                    >
                      {l.full_name}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-[#E5E7EB] px-4 py-2 text-sm font-medium text-[#111827] hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={form.formState.isSubmitting}
              className="rounded-xl bg-[#172554] px-5 py-2 text-sm font-semibold text-white hover:bg-[#1e3a8a] disabled:opacity-60"
            >
              {form.formState.isSubmitting ? 'Saving...' : editing ? 'Save Changes' : 'Create Project'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Project Metrics Modal */}
      <Modal
        open={Boolean(reportModal)}
        onClose={() => setReportModal(null)}
        title={reportModal ? `Project Metrics — ${reportModal.title}` : 'Project Metrics'}
        subtitle="Live analytics from GET /api/reports/project/{project_id}"
        maxWidth="max-w-xl"
      >
        {reportModal && (
          <div className="space-y-5">
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-3">
                <p className="text-[11px] font-medium text-[#6B7280]">Work Packages</p>
                <p className="mt-1 text-xl font-bold text-[#111827]">{reportModal.total_work_assignments}</p>
              </div>
              <div className="rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-3">
                <p className="text-[11px] font-medium text-[#6B7280]">Total Tasks</p>
                <p className="mt-1 text-xl font-bold text-[#111827]">{reportModal.total_tasks}</p>
              </div>
              <div className="rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-3">
                <p className="text-[11px] font-medium text-[#6B7280]">Avg Progress</p>
                <p className="mt-1 text-xl font-bold text-[#16A34A]">{reportModal.avg_progress_pct}%</p>
              </div>
            </div>

            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={Object.entries(reportModal.tasks_by_status).map(([k, v]) => ({
                    status: formatStatusLabel(k),
                    count: v,
                  }))}
                  margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
                  <XAxis dataKey="status" tick={{ fontSize: 10, fill: '#6B7280' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#6B7280' }} axisLine={false} tickLine={false} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#2563EB" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Project"
        message={`Are you sure you want to delete "${deleteTarget?.title}"? Associated work assignments and tasks will be permanently removed.`}
        confirmLabel="Delete Project"
        loading={deleting}
      />
    </AppLayout>
  );
}
