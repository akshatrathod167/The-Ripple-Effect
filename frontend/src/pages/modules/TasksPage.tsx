import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useSearchParams } from 'react-router-dom';
import {
  AlertOctagon,
  Check,
  CheckCircle2,
  ClipboardList,
  Plus,
  RotateCw,
  Search,
  Send,
  UserPlus,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { tasksApi, teamsApi, usersApi, workApi } from '../../api/services';
import { getErrorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import type { TaskOut, TeamMemberOut, WorkOut } from '../../types/api';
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
}

export function TasksPage() {
  const { user } = useAuth();
  const canLead = user?.role === 'manager' || user?.role === 'team_leader';
  const isManager = user?.role === 'manager';

  const [tasks, setTasks] = useState<TaskOut[]>([]);
  const [works, setWorks] = useState<WorkOut[]>([]);
  const [employees, setEmployees] = useState<TeamMemberOut[]>([]);
  const [employeesLoading, setEmployeesLoading] = useState(false);
  const [employeesError, setEmployeesError] = useState<string | null>(null);
  const [empSearch, setEmpSearch] = useState('');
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

  const [searchParams, setSearchParams] = useSearchParams();

  const loadEmployees = async () => {
    if (!canLead) return;
    setEmployeesLoading(true);
    setEmployeesError(null);
    try {
      let members = await teamsApi.getMyMembers();
      if (!members || members.length === 0) {
        const allUsers = await usersApi.list();
        members = allUsers
          .filter((u) => u.role === 'employee' && u.is_active)
          .map((u) => ({
            id: u.id,
            full_name: u.full_name,
            email: u.email,
            role: u.role,
            team_id: u.department_id,
            team_name: 'Associate Team',
            teams: ['Associate Team'],
            is_active: u.is_active,
          }));
      }
      setEmployees(members);
    } catch (err) {
      setEmployeesError(getErrorMessage(err, 'Failed to load team employees'));
    } finally {
      setEmployeesLoading(false);
    }
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const [t, w] = await Promise.all([tasksApi.list(), workApi.list()]);
      setTasks(t);
      setWorks(w);
      if (canLead) {
        await loadEmployees();
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load tasks'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [canLead]);

  // Handle URL preselection from Leader Dashboard (e.g. /leader/tasks?assignee=5)
  useEffect(() => {
    const preselected = searchParams.get('assignee');
    if (preselected && canLead && works.length > 0) {
      const numId = Number(preselected);
      setSelectedAssigneeIds([numId]);
      const acceptedWorks = works.filter((w) => w.status === 'accepted' || w.status === 'in_progress');
      const defaultWork = acceptedWorks[0] || works[0];
      form.reset({
        work_assignment_id: defaultWork ? String(defaultWork.id) : '',
        parent_task_id: '',
        title: '',
        description: '',
        deadline: '',
      });
      setCreateOpen(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, canLead, works]);

  const filteredEmployees = useMemo(() => {
    const q = empSearch.trim().toLowerCase();
    if (!q) return employees;
    return employees.filter(
      (e) =>
        e.full_name.toLowerCase().includes(q) ||
        e.email.toLowerCase().includes(q) ||
        (e.team_name ?? '').toLowerCase().includes(q)
    );
  }, [employees, empSearch]);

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
    setEmpSearch('');
    const acceptedWorks = works.filter((w) => w.status === 'accepted' || w.status === 'in_progress');
    const defaultWork = acceptedWorks[0] || works[0];
    form.reset({
      work_assignment_id: defaultWork ? String(defaultWork.id) : '',
      parent_task_id: '',
      title: '',
      description: '',
      deadline: '',
    });
    setCreateOpen(true);
    if (employees.length === 0) {
      loadEmployees();
    }
  };

  const onCreateTask = async (values: TaskFormValues) => {
    setError(null);
    if (!values.work_assignment_id) {
      setError('Please select a work assignment.');
      return;
    }
    if (!values.title.trim()) {
      setError('Task title is required.');
      return;
    }

    try {
      const created = await tasksApi.create({
        work_assignment_id: Number(values.work_assignment_id),
        parent_task_id: values.parent_task_id ? Number(values.parent_task_id) : null,
        title: values.title.trim(),
        description: values.description.trim() || undefined,
        deadline: values.deadline || null,
        assignee_ids: selectedAssigneeIds,
      });
      setTasks((prev) => [created, ...prev]);
      setCreateOpen(false);
      setSelectedAssigneeIds([]);
      setSuccess('Task created and assignees notified.');
      window.dispatchEvent(new CustomEvent('rippleops:work-updated'));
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

          {/* Employee Multi-Select Interface */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#374151]">
                Assign Employees {selectedAssigneeIds.length > 0 && `(${selectedAssigneeIds.length} selected)`}
              </label>
              {selectedAssigneeIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedAssigneeIds([])}
                  className="text-xs text-[#2563EB] hover:underline"
                >
                  Clear all
                </button>
              )}
            </div>

            {/* Selected Chips */}
            {selectedAssigneeIds.length > 0 && (
              <div className="flex flex-wrap gap-1.5 p-2 rounded-xl bg-slate-50 border border-slate-200 max-h-24 overflow-y-auto">
                {selectedAssigneeIds.map((id) => {
                  const emp = employees.find((e) => e.id === id);
                  return (
                    <span
                      key={id}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#172554] text-white px-2.5 py-1 text-xs font-medium"
                    >
                      <span>{emp ? emp.full_name : `User #${id}`}</span>
                      <button
                        type="button"
                        onClick={() => setSelectedAssigneeIds((prev) => prev.filter((x) => x !== id))}
                        className="hover:text-red-300 transition-colors"
                        aria-label="Remove employee"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  );
                })}
              </div>
            )}

            {/* Search Bar */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#6B7280]" />
              <input
                type="text"
                value={empSearch}
                onChange={(e) => setEmpSearch(e.target.value)}
                placeholder="Search employees by name or email..."
                className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] pl-9 pr-3 text-sm focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              />
            </div>

            {/* Employee List Box */}
            {employeesLoading ? (
              <div className="rounded-xl border border-[#E5E7EB] p-4 text-center text-xs text-[#6B7280]">
                <RotateCw className="mx-auto h-5 w-5 animate-spin mb-1 text-[#2563EB]" />
                Loading team employees...
              </div>
            ) : employeesError ? (
              <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-[#DC2626] flex items-center justify-between">
                <span>{employeesError}</span>
                <button
                  type="button"
                  onClick={loadEmployees}
                  className="font-semibold underline hover:text-red-800"
                >
                  Retry
                </button>
              </div>
            ) : employees.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#E5E7EB] p-4 text-center text-xs text-[#6B7280]">
                <Users className="mx-auto h-6 w-6 text-[#9CA3AF] mb-1" />
                <p className="font-medium text-slate-700">No employees available</p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  No active employees belong to your authorized teams.
                </p>
              </div>
            ) : (
              <div className="rounded-xl border border-[#E5E7EB] bg-white divide-y divide-[#F1F5F9] max-h-52 overflow-y-auto">
                {/* Select All Row */}
                <div className="flex items-center justify-between px-3.5 py-2 bg-slate-50 sticky top-0 z-10 border-b border-[#E5E7EB]">
                  <label className="flex items-center gap-2 text-xs font-semibold text-[#111827] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={
                        filteredEmployees.length > 0 &&
                        filteredEmployees.every((e) => selectedAssigneeIds.includes(e.id))
                      }
                      onChange={(e) => {
                        if (e.target.checked) {
                          const toAdd = filteredEmployees.map((emp) => emp.id);
                          setSelectedAssigneeIds((prev) => Array.from(new Set([...prev, ...toAdd])));
                        } else {
                          const visibleIds = new Set(filteredEmployees.map((emp) => emp.id));
                          setSelectedAssigneeIds((prev) => prev.filter((id) => !visibleIds.has(id)));
                        }
                      }}
                      className="rounded border-[#D1D5DB] text-[#172554] focus:ring-[#172554] h-4 w-4"
                    />
                    <span>Select All Visible ({filteredEmployees.length})</span>
                  </label>
                  <span className="text-[11px] text-[#6B7280]">
                    {selectedAssigneeIds.length} of {employees.length} selected
                  </span>
                </div>

                {filteredEmployees.length === 0 ? (
                  <div className="p-4 text-center text-xs text-[#6B7280]">
                    No employees matching "{empSearch}"
                  </div>
                ) : (
                  filteredEmployees.map((emp) => {
                    const isSelected = selectedAssigneeIds.includes(emp.id);
                    return (
                      <label
                        key={emp.id}
                        className={`flex items-center gap-3 px-3.5 py-2.5 transition cursor-pointer hover:bg-slate-50 ${
                          isSelected ? 'bg-blue-50/40' : ''
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => {
                            setSelectedAssigneeIds((prev) =>
                              isSelected ? prev.filter((id) => id !== emp.id) : [...prev, emp.id]
                            );
                          }}
                          className="rounded border-[#D1D5DB] text-[#172554] focus:ring-[#172554] h-4 w-4"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-medium text-[#111827] truncate">
                              {emp.full_name}
                            </span>
                            {emp.team_name && (
                              <span className="ml-2 inline-flex items-center rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                                {emp.team_name}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[#6B7280] truncate">
                            {emp.email} · Employee
                          </p>
                        </div>
                      </label>
                    );
                  })
                )}
              </div>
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
      <Modal open={Boolean(assigneeModal)} onClose={() => { setAssigneeModal(null); setNewAssigneeId(''); }} title="Assign Team Member to Task">
        <div className="space-y-4">
          <p className="text-xs text-[#6B7280]">
            Click a team member below to assign them to Task <strong>#{assigneeModal?.id}</strong>. No ID typing needed.
          </p>

          <div className="max-h-64 overflow-y-auto space-y-1.5 rounded-xl border border-[#E5E7EB] p-2 bg-[#F7F8FA]">
            {employees.length === 0 ? (
              <p className="p-4 text-center text-xs text-[#6B7280]">Loading available employees...</p>
            ) : (
              employees.map((emp) => {
                const isSelected = String(emp.id) === newAssigneeId;
                return (
                  <button
                    key={emp.id}
                    type="button"
                    onClick={() => setNewAssigneeId(String(emp.id))}
                    className={`w-full flex items-center justify-between rounded-xl p-3 text-left text-xs transition border cursor-pointer ${
                      isSelected
                        ? 'border-[#2563EB] bg-blue-50 text-[#172554] shadow-xs'
                        : 'border-[#E5E7EB] bg-white hover:bg-slate-50 text-[#111827]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#172554] to-[#2563EB] text-xs font-bold text-white shadow-xs">
                        {emp.full_name.slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <p className="font-semibold text-[#111827]">{emp.full_name}</p>
                        <p className="text-[11px] text-[#6B7280]">{emp.email} · {emp.team_name || 'Associate'}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-[#475569]">
                        {emp.role === 'employee' ? 'Associate' : emp.role}
                      </span>
                      <div className={`h-4 w-4 rounded-full border flex items-center justify-center ${isSelected ? 'border-[#2563EB] bg-[#2563EB] text-white' : 'border-[#D1D5DB]'}`}>
                        {isSelected && <Check className="h-3 w-3" />}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                setAssigneeModal(null);
                setNewAssigneeId('');
              }}
              className="rounded-xl border border-[#E5E7EB] px-4 py-2 text-xs font-medium text-[#374151]"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!newAssigneeId}
              onClick={handleAddAssignee}
              className="rounded-xl bg-[#172554] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1e3a8a] disabled:opacity-50"
            >
              Assign Selected Employee
            </button>
          </div>
        </div>
      </Modal>
    </AppLayout>
  );
}
