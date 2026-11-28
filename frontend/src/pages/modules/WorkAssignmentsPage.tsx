import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import {
  Briefcase,
  CheckCircle,
  Edit2,
  HelpCircle,
  Plus,
  RotateCw,
  Send,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import { projectsApi, usersApi, workApi } from '../../api/services';
import { getErrorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import type { ProjectOut, UserOut, WorkOut, WorkStatus } from '../../types/api';
import { formatDate } from '../../utils/format';
import { AppLayout } from '../../components/layout/AppLayout';
import { AlertBanner, Card, EmptyState, Skeleton } from '../../components/ui/Primitives';
import { ConfirmDialog, Modal } from '../../components/ui/Modal';
import { StatusBadge } from '../../components/ui/StatusBadge';

interface WorkFormValues {
  project_id: string;
  title: string;
  description: string;
  assigned_to_leader_id: string;
  deadline: string;
  priority: string;
}

export function WorkAssignmentsPage() {
  const { user } = useAuth();
  const isManager = user?.role === 'manager';
  const isLeader = user?.role === 'team_leader';

  const [works, setWorks] = useState<WorkOut[]>([]);
  const [projects, setProjects] = useState<ProjectOut[]>([]);
  const [leaders, setLeaders] = useState<UserOut[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<WorkOut | null>(null);
  const [cancelTarget, setCancelTarget] = useState<WorkOut | null>(null);
  const [cancelling, setCancelling] = useState(false);

  // Leader status action modal (reject / clarification)
  const [reasonModal, setReasonModal] = useState<{ work: WorkOut; status: WorkStatus } | null>(null);
  const [reasonText, setReasonText] = useState('');

  // Document upload
  const [uploadTarget, setUploadTarget] = useState<WorkOut | null>(null);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const form = useForm<WorkFormValues>();

  const loadData = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [w, p] = await Promise.all([workApi.list(), projectsApi.list()]);
      setWorks(w);
      setProjects(p);
      if (isManager) {
        const u = await usersApi.list();
        setLeaders(u.filter((x) => x.role === 'team_leader' && x.is_active));
      } else if (user) {
        setLeaders([user]);
      }
    } catch (err) {
      if (!silent) {
        setError(getErrorMessage(err, 'Failed to load work assignments'));
      }
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    loadData();

    const handleFocus = () => loadData(true);
    const handleVisibility = () => {
      if (!document.hidden) loadData(true);
    };
    const handleWorkUpdated = () => loadData(true);

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('rippleops:work-updated', handleWorkUpdated);

    // Auto-poll every 10 seconds for real-time synchronization
    const timer = setInterval(() => loadData(true), 10000);

    return () => {
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('rippleops:work-updated', handleWorkUpdated);
      clearInterval(timer);
    };
  }, [isManager, user]);

  const projectMap = useMemo(() => new Map(projects.map((p) => [p.id, p.title])), [projects]);
  const leaderMap = useMemo(() => new Map(leaders.map((l) => [l.id, l.full_name])), [leaders]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return works.filter(
      (w) =>
        !q ||
        w.title.toLowerCase().includes(q) ||
        (w.description ?? '').toLowerCase().includes(q) ||
        w.status.toLowerCase().includes(q)
    );
  }, [works, search]);

  const openCreate = () => {
    setEditing(null);
    form.reset({
      project_id: projects[0] ? String(projects[0].id) : '',
      title: '',
      description: '',
      assigned_to_leader_id: '',
      deadline: '',
      priority: 'medium',
    });
    setModalOpen(true);
  };

  const openEdit = (w: WorkOut) => {
    setEditing(w);
    form.reset({
      project_id: String(w.project_id),
      title: w.title,
      description: w.description ?? '',
      assigned_to_leader_id: w.assigned_to_leader_id ? String(w.assigned_to_leader_id) : '',
      deadline: w.deadline ?? '',
      priority: w.priority ?? 'medium',
    });
    setModalOpen(true);
  };

  const onSubmit = async (values: WorkFormValues) => {
    setError(null);
    try {
      if (editing) {
        const updated = await workApi.update(editing.id, {
          title: values.title.trim(),
          description: values.description.trim() || undefined,
          assigned_to_leader_id: values.assigned_to_leader_id ? Number(values.assigned_to_leader_id) : null,
          deadline: values.deadline || null,
          priority: values.priority,
        });
        setWorks((prev) => prev.map((x) => (x.id === editing.id ? updated : x)));
        setSuccess('Work assignment updated.');
        window.dispatchEvent(new CustomEvent('rippleops:work-updated'));
      } else {
        const created = await workApi.create({
          project_id: Number(values.project_id),
          title: values.title.trim(),
          description: values.description.trim() || undefined,
          assigned_to_leader_id: values.assigned_to_leader_id ? Number(values.assigned_to_leader_id) : null,
          deadline: values.deadline || null,
          priority: values.priority,
        });
        setWorks((prev) => [created, ...prev]);
        setSuccess('Draft work assignment created.');
        window.dispatchEvent(new CustomEvent('rippleops:work-updated'));
      }
      setModalOpen(false);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to save work assignment'));
    }
  };

  const handlePublish = async (id: number) => {
    setError(null);
    try {
      const updated = await workApi.publish(id);
      setWorks((prev) => prev.map((w) => (w.id === id ? updated : w)));
      setSuccess('Work assignment published and leader notified.');
      window.dispatchEvent(new CustomEvent('rippleops:work-updated'));
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to publish work'));
    }
  };

  const handleStatusUpdate = async (workId: number, status: WorkStatus, reason?: string) => {
    setError(null);
    try {
      const updated = await workApi.updateStatus(workId, { status, reason });
      setWorks((prev) => prev.map((w) => (w.id === workId ? updated : w)));
      setSuccess(`Work marked as ${status.replace(/_/g, ' ')}.`);
      setReasonModal(null);
      setReasonText('');
      window.dispatchEvent(new CustomEvent('rippleops:work-updated'));
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to update status'));
    }
  };

  const handleCancelWork = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      await workApi.cancel(cancelTarget.id);
      setWorks((prev) =>
        prev.map((w) => (w.id === cancelTarget.id ? { ...w, status: 'cancelled' } : w))
      );
      setCancelTarget(null);
      setSuccess('Work assignment cancelled.');
      window.dispatchEvent(new CustomEvent('rippleops:work-updated'));
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to cancel work'));
    } finally {
      setCancelling(false);
    }
  };

  const handleUpload = async () => {
    if (!uploadTarget || !uploadFile) return;
    setUploading(true);
    setError(null);
    try {
      const res = await workApi.uploadDocument(uploadTarget.id, uploadFile);
      setSuccess(`Uploaded "${res.filename}" (Doc #${res.document_id}).`);
      setUploadTarget(null);
      setUploadFile(null);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to upload document'));
    } finally {
      setUploading(false);
    }
  };

  return (
    <AppLayout
      title={isLeader ? 'Assigned Work Packages' : 'Work Assignments'}
      subtitle={
        isLeader
          ? 'Accept, clarify, or upload deliverables for work packages assigned to your team.'
          : 'Create, publish, and oversee project work assignments across Team Leaders.'
      }
      breadcrumbs={[{ label: 'Work Assignments' }]}
      searchQuery={search}
      onSearchChange={setSearch}
      actions={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => loadData(false)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
          >
            <RotateCw className="h-3.5 w-3.5" />
            Refresh
          </button>
          {isManager && (
            <button
              type="button"
              onClick={openCreate}
              disabled={projects.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#172554] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#1e3a8a] disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              New Work Assignment
            </button>
          )}
        </div>
      }
    >
      <div className="space-y-5">
        {error && <AlertBanner type="error" message={error} onClose={() => setError(null)} />}
        {success && <AlertBanner type="success" message={success} onClose={() => setSuccess(null)} />}

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <Card key={i}>
                <Skeleton className="h-5 w-48" />
                <Skeleton className="mt-2 h-4 w-80" />
              </Card>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<Briefcase className="h-6 w-6" />}
            title="No work assignments"
            description={
              isManager
                ? 'Create a draft work assignment linked to a project and publish it to a Team Leader.'
                : 'No work assignments have been assigned to you yet.'
            }
          />
        ) : (
          <div className="space-y-3">
            {filtered.map((w) => (
              <Card key={w.id} className="transition hover:shadow-md">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-[#6B7280]">WRK-{w.id}</span>
                      <StatusBadge status={w.status} />
                      {w.priority && <StatusBadge status={w.priority} />}
                      <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-[#374151]">
                        {projectMap.get(w.project_id) || `Project #${w.project_id}`}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-[#111827]">{w.title}</h3>
                    {w.description && <p className="text-xs text-[#6B7280]">{w.description}</p>}
                    <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-[#6B7280]">
                      <span>
                        Leader:{' '}
                        <strong className="text-[#111827]">
                          {w.assigned_to_leader_id
                            ? leaderMap.get(w.assigned_to_leader_id) || `User #${w.assigned_to_leader_id}`
                            : 'Unassigned'}
                        </strong>
                      </span>
                      <span>Deadline: {formatDate(w.deadline)}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setUploadTarget(w)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E7EB] px-3 py-1.5 text-xs font-medium text-[#111827] hover:bg-slate-50"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      Upload Doc
                    </button>

                    {isManager && w.status === 'draft' && (
                      <button
                        type="button"
                        onClick={() => handlePublish(w.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                      >
                        <Send className="h-3.5 w-3.5" />
                        Publish
                      </button>
                    )}

                    {isManager && w.status !== 'cancelled' && (
                      <>
                        <button
                          type="button"
                          onClick={() => openEdit(w)}
                          className="inline-flex items-center gap-1 rounded-xl border border-[#E5E7EB] px-3 py-1.5 text-xs font-medium text-[#111827] hover:bg-slate-50"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setCancelTarget(w)}
                          className="inline-flex items-center gap-1 rounded-xl border border-red-200 px-3 py-1.5 text-xs font-medium text-[#DC2626] hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Cancel
                        </button>
                      </>
                    )}

                    {isLeader && w.status === 'published' && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleStatusUpdate(w.id, 'accepted')}
                          className="inline-flex items-center gap-1 rounded-xl bg-[#16A34A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-green-700"
                        >
                          <CheckCircle className="h-3.5 w-3.5" />
                          Accept
                        </button>
                        <button
                          type="button"
                          onClick={() => setReasonModal({ work: w, status: 'clarification_requested' })}
                          className="inline-flex items-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                        >
                          <HelpCircle className="h-3.5 w-3.5" />
                          Clarify
                        </button>
                        <button
                          type="button"
                          onClick={() => setReasonModal({ work: w, status: 'rejected' })}
                          className="inline-flex items-center gap-1 rounded-xl border border-red-200 px-3 py-1.5 text-xs font-semibold text-[#DC2626] hover:bg-red-50"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Reject
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Create/Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Work #${editing.id}` : 'New Work Assignment'}
      >
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          {!editing && (
            <div>
              <label className="block text-xs font-semibold uppercase text-[#374151]">Project *</label>
              <select
                {...form.register('project_id', { required: true })}
                className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] px-3 text-sm"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold uppercase text-[#374151]">Title *</label>
            <input
              type="text"
              {...form.register('title', { required: true })}
              placeholder="Backend Auth & RBAC Rollout"
              className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] px-3.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase text-[#374151]">Description</label>
            <textarea
              rows={3}
              {...form.register('description')}
              className="mt-1.5 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-3 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold uppercase text-[#374151]">Team Leader</label>
              <select
                {...form.register('assigned_to_leader_id')}
                className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] px-3 text-sm"
              >
                <option value="">Unassigned</option>
                {leaders.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.full_name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-[#374151]">Priority</label>
              <select
                {...form.register('priority')}
                className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] px-3 text-sm"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-[#374151]">Deadline</label>
              <input
                type="date"
                {...form.register('deadline')}
                className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] px-3 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-[#E5E7EB] px-4 py-2 text-sm font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#172554] px-5 py-2 text-sm font-semibold text-white"
            >
              {editing ? 'Save Changes' : 'Create Draft'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Leader Reject / Clarify Modal */}
      <Modal
        open={Boolean(reasonModal)}
        onClose={() => setReasonModal(null)}
        title={
          reasonModal?.status === 'rejected' ? 'Reject Work Assignment' : 'Request Clarification'
        }
      >
        <div className="space-y-4">
          <textarea
            rows={3}
            value={reasonText}
            onChange={(e) => setReasonText(e.target.value)}
            placeholder="Provide details or questions for the Manager..."
            className="w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-3 text-sm"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setReasonModal(null)}
              className="rounded-xl border border-[#E5E7EB] px-4 py-2 text-sm font-medium"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() =>
                reasonModal && handleStatusUpdate(reasonModal.work.id, reasonModal.status, reasonText)
              }
              className="rounded-xl bg-[#172554] px-4 py-2 text-sm font-semibold text-white"
            >
              Submit
            </button>
          </div>
        </div>
      </Modal>

      {/* Document Upload Modal */}
      <Modal
        open={Boolean(uploadTarget)}
        onClose={() => setUploadTarget(null)}
        title={`Upload Document — ${uploadTarget?.title}`}
      >
        <div className="space-y-4">
          <input
            type="file"
            onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)}
            className="block w-full text-sm text-[#6B7280] file:mr-4 file:rounded-xl file:border-0 file:bg-[#172554] file:px-4 file:py-2 file:text-xs file:font-semibold file:text-white"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setUploadTarget(null)}
              className="rounded-xl border border-[#E5E7EB] px-4 py-2 text-sm font-medium"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!uploadFile || uploading}
              onClick={handleUpload}
              className="rounded-xl bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
            >
              {uploading ? 'Uploading...' : 'Upload'}
            </button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={handleCancelWork}
        title="Cancel Work Assignment"
        message={`Cancel "${cancelTarget?.title}"? Its status will be set to cancelled.`}
        confirmLabel="Cancel Work"
        loading={cancelling}
      />
    </AppLayout>
  );
}
