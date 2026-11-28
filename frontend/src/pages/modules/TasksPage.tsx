import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import {
  AlertOctagon,
  Check,
  CheckCircle2,
  ClipboardList,
  Plus,
  Send,
  UserPlus,
  XCircle,
} from 'lucide-react';
import { tasksApi, usersApi, workApi } from '../../api/services';
import { getErrorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import type { TaskOut, UserOut, WorkOut } from '../../types/api';
import { formatDate } from '../../utils/format';
import { AppLayout } from '../../components/layout/AppLayout';
import { AlertBanner, Card, EmptyState, Skeleton } from '../../components/ui/Primitives';
import { Modal } from '../../components/ui/Modal';
import { StatusBadge } from '../../components/ui/StatusBadge';

interface TaskFormValues {
  work_assignment_id: string;
  parent_task_id: string;
  title: string;
  description: string;
  deadline: string;
  assignee_ids_raw: string;
}

export function TasksPage() {
  const { user } = useAuth();
  const canLead = user?.role === 'manager' || user?.role === 'team_leader';
  const isManager = user?.role === 'manager';

  const [tasks, setTasks] = useState<TaskOut[]>([]);
  const [works, setWorks] = useState<WorkOut[]>([]);
  const [employees, setEmployees] = useState<UserOut[]>([]);
  const [selectedAssigneeIds, setSelectedAssigneeIds] = useState<number[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [blockerModal, setBlockerModal] = useState<TaskOut | null>(null);
  const [blockerNote, setBlockerNote] = useState('');
  const [submitModal, setSubmitModal] = useState<TaskOut | null>(null);
  const [submissionNote, setSubmissionNote] = useState('');
  const [reviewModal, setReviewModal] = useState<TaskOut | null>(null);
  const [reviewNote, setReviewNote] = useState('');
  const [assigneeModal, setAssigneeModal] = useState<TaskOut | null>(null);
  const [newAssigneeId, setNewAssigneeId] = useState('');

  const form = useForm<TaskFormValues>();

  const loadData = async () => {
    setLoading(true);
    try {
      const [t, w] = await Promise.all([tasksApi.list(), workApi.list()]);
      setTasks(t);
      setWorks(w);
      if (isManager) {
        const u = await usersApi.list();
        setEmployees(u.filter((x) => x.is_active));
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load tasks'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [isManager]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter(
      (t) =>
        !q ||
        t.title.toLowerCase().includes(q) ||
        (t.description ?? '').toLowerCase().includes(q) ||
        t.status.toLowerCase().includes(q)
    );
  }, [tasks, search]);

  const openCreate = () => {
    setSelectedAssigneeIds([]);
    form.reset({
      work_assignment_id: works[0] ? String(works[0].id) : '',
      parent_task_id: '',
      title: '',
      description: '',
      deadline: '',
      assignee_ids_raw: '',
    });
    setCreateOpen(true);
  };

  const onCreateTask = async (values: TaskFormValues) => {
    setError(null);
    const parsedRaw = values.assignee_ids_raw
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isInteger(n) && n > 0);
    const assignee_ids = Array.from(new Set([...selectedAssigneeIds, ...parsedRaw]));

    try {
      const created = await tasksApi.create({
        work_assignment_id: Number(values.work_assignment_id),
        parent_task_id: values.parent_task_id ? Number(values.parent_task_id) : null,
        title: values.title.trim(),
        description: values.description.trim() || undefined,
        deadline: values.deadline || null,
        assignee_ids,
      });
      setTasks((prev) => [created, ...prev]);
      setCreateOpen(false);
      setSuccess('Task created and assignees notified.');
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to create task'));
    }
  };

  const handleAcknowledge = async (id: number) => {
    try {
      await tasksApi.acknowledge(id);
      setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, status: 'acknowledged' } : t)));
      setSuccess('Task acknowledged.');
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to acknowledge task'));
    }
  };

  const handleProgress = async (id: number, pct: number) => {
    try {
      await tasksApi.updateProgress(id, pct);
      setTasks((prev) =>
        prev.map((t) => (t.id === id ? { ...t, progress_pct: pct, status: 'in_progress' } : t))
      );
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to update progress'));
    }
  };

  const handleReportBlocker = async () => {
    if (!blockerModal || !blockerNote.trim()) return;
    try {
      await tasksApi.reportBlocker(blockerModal.id, blockerNote.trim());
      setTasks((prev) =>
        prev.map((t) => (t.id === blockerModal.id ? { ...t, status: 'blocked' } : t))
      );
      setBlockerModal(null);
      setBlockerNote('');
      setSuccess('Blocker reported.');
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to report blocker'));
    }
  };

  const handleSubmitDeliverable = async () => {
    if (!submitModal) return;
    try {
      await tasksApi.submit(submitModal.id, submissionNote.trim() || undefined);
      setTasks((prev) =>
        prev.map((t) =>
          t.id === submitModal.id ? { ...t, status: 'pending_review', progress_pct: 100 } : t
        )
      );
      setSubmitModal(null);
      setSubmissionNote('');
      setSuccess('Task submitted for leader review.');
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to submit task'));
    }
  };

  const handleReview = async (approved: boolean) => {
    if (!reviewModal) return;
    try {
      const res = await tasksApi.review(reviewModal.id, approved, reviewNote.trim() || undefined);
      setTasks((prev) =>
        prev.map((t) =>
          t.id === reviewModal.id
            ? { ...t, status: approved ? 'completed' : 'corrections_needed' }
            : t
        )
      );
      setReviewModal(null);
      setReviewNote('');
      setSuccess(`Review recorded (${res.status}).`);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to record review'));
    }
  };

  const handleAddAssignee = async () => {
    if (!assigneeModal || !newAssigneeId) return;
    try {
      await tasksApi.addAssignee(assigneeModal.id, Number(newAssigneeId));
      setAssigneeModal(null);
      setNewAssigneeId('');
      setSuccess('Assignee added and notified.');
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to add assignee'));
    }
  };

  return (
    <AppLayout
      title={canLead ? 'Tasks & Deliverables' : 'My Tasks'}
      subtitle={
        canLead
          ? 'Decompose work packages into actionable tasks, assign team members, and review deliverables.'
          : 'Acknowledge assignments, update progress, report blockers, and submit completed deliverables.'
      }
      breadcrumbs={[{ label: 'Tasks' }]}
      searchQuery={search}
      onSearchChange={setSearch}
      actions={
        canLead && (
          <button
            type="button"
            onClick={openCreate}
            disabled={works.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#172554] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1e3a8a] disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            New Task
          </button>
        )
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
                <Skeleton className="mt-3 h-4 w-full" />
              </Card>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<ClipboardList className="h-6 w-6" />}
            title="No tasks found"
            description={
              canLead
                ? 'Create a task under an accepted work assignment.'
                : 'Tasks assigned to you will appear here.'
            }
          />
        ) : (
          <div className="space-y-3">
            {filtered.map((t) => (
              <Card key={t.id} className="space-y-3.5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-[#6B7280]">TSK-{t.id}</span>
                      <StatusBadge status={t.status} />
                      <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-[#374151]">
                        Work #{t.work_assignment_id}
                      </span>
                      {t.parent_task_id && (
                        <span className="text-[11px] text-[#6B7280]">Subtask of #{t.parent_task_id}</span>
                      )}
                    </div>
                    <h3 className="mt-1.5 text-base font-bold text-[#111827]">{t.title}</h3>
                    {t.description && <p className="mt-1 text-xs text-[#6B7280]">{t.description}</p>}
                    <p className="mt-1.5 text-xs text-[#6B7280]">Deadline: {formatDate(t.deadline)}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {t.status === 'pending' && (
                      <button
                        type="button"
                        onClick={() => handleAcknowledge(t.id)}
                        className="inline-flex items-center gap-1 rounded-xl border border-[#E5E7EB] px-3 py-1.5 text-xs font-medium text-[#111827] hover:bg-slate-50"
                      >
                        <Check className="h-3.5 w-3.5 text-[#2563EB]" />
                        Acknowledge
                      </button>
                    )}

                    {t.status !== 'completed' && t.status !== 'cancelled' && (
                      <>
                        <button
                          type="button"
                          onClick={() => setBlockerModal(t)}
                          className="inline-flex items-center gap-1 rounded-xl border border-red-200 px-3 py-1.5 text-xs font-medium text-[#DC2626] hover:bg-red-50"
                        >
                          <AlertOctagon className="h-3.5 w-3.5" />
                          Report Blocker
                        </button>
                        <button
                          type="button"
                          onClick={() => setSubmitModal(t)}
                          className="inline-flex items-center gap-1 rounded-xl bg-[#2563EB] px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                        >
                          <Send className="h-3.5 w-3.5" />
                          Submit
                        </button>
                      </>
                    )}

                    {canLead && (
                      <>
                        <button
                          type="button"
                          onClick={() => setAssigneeModal(t)}
                          className="inline-flex items-center gap-1 rounded-xl border border-[#E5E7EB] px-3 py-1.5 text-xs font-medium text-[#111827] hover:bg-slate-50"
                        >
                          <UserPlus className="h-3.5 w-3.5" />
                          Assign
                        </button>
                        {t.status === 'pending_review' && (
                          <button
                            type="button"
                            onClick={() => setReviewModal(t)}
                            className="inline-flex items-center gap-1 rounded-xl bg-[#16A34A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-green-700"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Review
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {/* Progress Bar + Interactive Slider */}
                <div className="flex flex-col sm:flex-row sm:items-center gap-3 rounded-xl bg-[#F7F8FA] px-4 py-2.5">
                  <span className="text-xs font-semibold text-[#374151] w-28">
                    Progress: {t.progress_pct}%
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={t.progress_pct}
                    disabled={t.status === 'completed' || t.status === 'cancelled'}
                    onChange={(e) => handleProgress(t.id, Number(e.target.value))}
                    className="h-2 flex-1 cursor-pointer accent-[#2563EB]"
                  />
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Create Task Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Task" maxWidth="max-w-lg">
        <form onSubmit={form.handleSubmit(onCreateTask)} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase text-[#374151]">
              Work Assignment *
            </label>
            <select
              {...form.register('work_assignment_id', { required: true })}
              className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] px-3 text-sm"
            >
              {works.map((w) => (
                <option key={w.id} value={w.id}>
                  #{w.id} — {w.title} ({w.status})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase text-[#374151]">Task Title *</label>
            <input
              type="text"
              {...form.register('title', { required: true })}
              placeholder="Implement API validation middleware"
              className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] px-3.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase text-[#374151]">Description</label>
            <textarea
              rows={2}
              {...form.register('description')}
              className="mt-1.5 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-3 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase text-[#374151]">Deadline</label>
              <input
                type="date"
                {...form.register('deadline')}
                className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-[#374151]">
                Parent Task ID (optional)
              </label>
              <input
                type="number"
                {...form.register('parent_task_id')}
                placeholder="e.g. 12"
                className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] px-3 text-sm"
              />
            </div>
          </div>

          {employees.length > 0 && (
            <div>
              <label className="block text-xs font-semibold uppercase text-[#374151]">
                Select Assignees
              </label>
              <div className="mt-1.5 flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                {employees.map((emp) => {
                  const active = selectedAssigneeIds.includes(emp.id);
                  return (
                    <button
                      key={emp.id}
                      type="button"
                      onClick={() =>
                        setSelectedAssigneeIds((prev) =>
                          active ? prev.filter((x) => x !== emp.id) : [...prev, emp.id]
                        )
                      }
                      className={`rounded-lg border px-2.5 py-1 text-xs ${
                        active
                          ? 'border-[#172554] bg-[#172554] text-white'
                          : 'border-[#E5E7EB] bg-white text-[#6B7280]'
                      }`}
                    >
                      {emp.full_name} (#{emp.id})
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold uppercase text-[#374151]">
              Assignee User IDs (comma-separated)
            </label>
            <input
              type="text"
              {...form.register('assignee_ids_raw')}
              placeholder="e.g. 3, 4"
              className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] px-3.5 text-sm"
            />
            {!isManager && (
              <p className="mt-1 text-[11px] text-[#6B7280]">
                Note: Backend GET /api/users/ is restricted to managers, so Team Leaders enter numeric user IDs directly.
              </p>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="rounded-xl border border-[#E5E7EB] px-4 py-2 text-sm font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#172554] px-5 py-2 text-sm font-semibold text-white"
            >
              Create Task
            </button>
          </div>
        </form>
      </Modal>

      {/* Blocker Modal */}
      <Modal open={Boolean(blockerModal)} onClose={() => setBlockerModal(null)} title="Report Task Blocker">
        <div className="space-y-4">
          <textarea
            rows={3}
            value={blockerNote}
            onChange={(e) => setBlockerNote(e.target.value)}
            placeholder="Describe what is blocking progress..."
            className="w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-3 text-sm"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setBlockerModal(null)}
              className="rounded-xl border border-[#E5E7EB] px-4 py-2 text-sm font-medium"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleReportBlocker}
              className="rounded-xl bg-[#DC2626] px-4 py-2 text-sm font-semibold text-white"
            >
              Flag Blocker
            </button>
          </div>
        </div>
      </Modal>

      {/* Submit Deliverable Modal */}
      <Modal open={Boolean(submitModal)} onClose={() => setSubmitModal(null)} title="Submit Deliverable">
        <div className="space-y-4">
          <textarea
            rows={3}
            value={submissionNote}
            onChange={(e) => setSubmissionNote(e.target.value)}
            placeholder="Summary of completed deliverable or verification notes..."
            className="w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-3 text-sm"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setSubmitModal(null)}
              className="rounded-xl border border-[#E5E7EB] px-4 py-2 text-sm font-medium"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSubmitDeliverable}
              className="rounded-xl bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white"
            >
              Submit for Review
            </button>
          </div>
        </div>
      </Modal>

      {/* Review Modal */}
      <Modal open={Boolean(reviewModal)} onClose={() => setReviewModal(null)} title={`Review Task — ${reviewModal?.title}`}>
        <div className="space-y-4">
          <textarea
            rows={3}
            value={reviewNote}
            onChange={(e) => setReviewNote(e.target.value)}
            placeholder="Review feedback or correction instructions..."
            className="w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-3 text-sm"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => handleReview(false)}
              className="inline-flex items-center gap-1 rounded-xl border border-red-200 px-4 py-2 text-sm font-semibold text-[#DC2626] hover:bg-red-50"
            >
              <XCircle className="h-4 w-4" />
              Request Corrections
            </button>
            <button
              type="button"
              onClick={() => handleReview(true)}
              className="inline-flex items-center gap-1 rounded-xl bg-[#16A34A] px-4 py-2 text-sm font-semibold text-white hover:bg-green-700"
            >
              <CheckCircle2 className="h-4 w-4" />
              Approve
            </button>
          </div>
        </div>
      </Modal>

      {/* Add Assignee Modal */}
      <Modal open={Boolean(assigneeModal)} onClose={() => setAssigneeModal(null)} title="Add Task Assignee">
        <div className="space-y-4">
          {employees.length > 0 ? (
            <select
              value={newAssigneeId}
              onChange={(e) => setNewAssigneeId(e.target.value)}
              className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] px-3 text-sm"
            >
              <option value="">Select user...</option>
              {employees.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.full_name} ({u.role})
                </option>
              ))}
            </select>
          ) : (
            <input
              type="number"
              value={newAssigneeId}
              onChange={(e) => setNewAssigneeId(e.target.value)}
              placeholder="Enter numeric User ID"
              className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] px-3.5 text-sm"
            />
          )}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAssigneeModal(null)}
              className="rounded-xl border border-[#E5E7EB] px-4 py-2 text-sm font-medium"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleAddAssignee}
              className="rounded-xl bg-[#172554] px-4 py-2 text-sm font-semibold text-white"
            >
              Add Assignee
            </button>
          </div>
        </div>
      </Modal>
    </AppLayout>
  );
}
