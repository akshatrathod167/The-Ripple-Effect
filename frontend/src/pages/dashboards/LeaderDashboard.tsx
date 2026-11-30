import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUpRight,
  Briefcase,
  Calendar,
  CheckCircle,
  CheckCircle2,
  ClipboardList,
  HelpCircle,
  RefreshCw,
  TrendingUp,
  Users,
  XCircle,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { meetingsApi, reportsApi, tasksApi, teamsApi, usersApi, workApi } from '../../api/services';
import { getErrorMessage } from '../../api/client';
import type { MeetingOut, TaskOut, TeamMemberOut, TeamReport, WorkOut, WorkStatus } from '../../types/api';
import { formatDate, formatDateTime, formatStatusLabel } from '../../utils/format';
import { AppLayout } from '../../components/layout/AppLayout';
import { AlertBanner, Card, EmptyState, KpiCard, Skeleton } from '../../components/ui/Primitives';
import { Modal } from '../../components/ui/Modal';
import { StatusBadge } from '../../components/ui/StatusBadge';

export function LeaderDashboard() {
  const [report, setReport] = useState<TeamReport | null>(null);
  const [works, setWorks] = useState<WorkOut[]>([]);
  const [tasks, setTasks] = useState<TaskOut[]>([]);
  const [meetings, setMeetings] = useState<MeetingOut[]>([]);
  const [teamMembers, setTeamMembers] = useState<TeamMemberOut[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Quick action modal for clarification or rejection
  const [reasonModal, setReasonModal] = useState<{ work: WorkOut; status: WorkStatus } | null>(null);
  const [reasonText, setReasonText] = useState('');

  const loadData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    else setRefreshing(true);
    try {
      const [rep, wrk, tsk, mtg, mem] = await Promise.all([
        reportsApi.myTeam(),
        workApi.list(),
        tasksApi.list(),
        meetingsApi.list(),
        teamsApi.getMyMembers().catch(() => []),
      ]);
      setReport(rep);
      setWorks(wrk);
      setTasks(tsk);
      setMeetings(mtg);

      if (mem && mem.length > 0) {
        setTeamMembers(mem);
      } else {
        const allUsers = await usersApi.list().catch(() => []);
        const employeeUsers = allUsers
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
        setTeamMembers(employeeUsers);
      }
      setError(null);
    } catch (err) {
      if (!silent) setError(getErrorMessage(err, 'Failed to load team leader workspace'));
    } finally {
      if (!silent) setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData(false);

    // Auto-refresh when tab is focused, reopened, or when a work update event occurs
    const onFocus = () => loadData(true);
    const onVisibilityChange = () => {
      if (!document.hidden) loadData(true);
    };
    const onWorkUpdated = () => loadData(true);

    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('rippleops:work-updated', onWorkUpdated);

    // Background polling every 10 seconds for real-time synchronization
    const interval = window.setInterval(() => loadData(true), 10000);

    return () => {
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('rippleops:work-updated', onWorkUpdated);
      window.clearInterval(interval);
    };
  }, [loadData]);

  const chartData = useMemo(() => {
    if (!report) return [];
    return Object.entries(report.tasks_by_status)
      .filter(([, count]) => count > 0)
      .map(([status, count]) => ({
        name: formatStatusLabel(status),
        count,
      }));
  }, [report]);

  const pendingReviewTasks = useMemo(
    () => tasks.filter((t) => t.status === 'pending_review'),
    [tasks]
  );

  // Show all active/assigned work packages, not just published/accepted
  const assignedWork = useMemo(
    () => works.filter((w) => w.status !== 'cancelled'),
    [works]
  );

  const handleQuickStatusUpdate = async (workId: number, status: WorkStatus, reason?: string) => {
    setError(null);
    try {
      const updated = await workApi.updateStatus(workId, { status, reason });
      setWorks((prev) => prev.map((w) => (w.id === workId ? updated : w)));
      setSuccess(`Work assignment #${workId} marked as ${formatStatusLabel(status)}.`);
      setReasonModal(null);
      setReasonText('');
      window.dispatchEvent(new CustomEvent('rippleops:work-updated'));
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to update work status'));
    }
  };

  return (
    <AppLayout
      title="Team Leader Dashboard"
      subtitle="Monitor assigned work packages, decompose deliverables into tasks, and review team progress."
      actions={
        <>
          <button
            type="button"
            onClick={() => loadData(true)}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-xs font-semibold text-[#111827] hover:bg-slate-50 disabled:opacity-50"
            title="Refresh dashboard data"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin text-[#2563EB]' : 'text-[#6B7280]'}`} />
            Refresh
          </button>
          <Link
            to="/leader/work"
            className="rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2 text-xs font-semibold text-[#111827] hover:bg-slate-50"
          >
            Review Assigned Work
          </Link>
          <Link
            to="/leader/tasks"
            className="rounded-xl bg-[#172554] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1e3a8a]"
          >
            Manage Tasks
          </Link>
        </>
      }
    >
      <div className="space-y-6">
        {error && <AlertBanner type="error" message={error} onClose={() => setError(null)} />}
        {success && <AlertBanner type="success" message={success} onClose={() => setSuccess(null)} />}

        {loading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <Card key={i}>
                <Skeleton className="h-4 w-24" />
                <Skeleton className="mt-3 h-8 w-16" />
              </Card>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard
              label="Assigned Work"
              value={assignedWork.length}
              subtext={`${works.filter((w) => w.status === 'published').length} awaiting response`}
              icon={<Briefcase className="h-5 w-5" />}
              accentColor="bg-[#172554]/10 text-[#172554]"
            />
            <KpiCard
              label="Tasks Created"
              value={report?.tasks_created ?? tasks.length}
              subtext={`${pendingReviewTasks.length} pending your review`}
              icon={<ClipboardList className="h-5 w-5" />}
              accentColor="bg-blue-50 text-[#2563EB]"
            />
            <KpiCard
              label="Avg Task Progress"
              value={`${report?.avg_progress ?? 0}%`}
              subtext={`${report?.tasks_by_status?.completed ?? 0} completed`}
              icon={<TrendingUp className="h-5 w-5" />}
              accentColor="bg-green-50 text-[#16A34A]"
            />
            <KpiCard
              label="Blocked Tasks"
              value={report?.tasks_by_status?.blocked ?? 0}
              subtext="Immediate team unblocking"
              icon={<AlertTriangle className="h-5 w-5" />}
              accentColor="bg-red-50 text-[#DC2626]"
            />
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <div className="space-y-6 xl:col-span-8">
            <Card>
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-sm font-semibold text-[#111827]">Team Task Status Distribution</h2>
                  <p className="text-xs text-[#6B7280]">From GET /api/reports/my-team</p>
                </div>
                <Link to="/leader/tasks" className="text-xs font-medium text-[#2563EB] hover:underline flex items-center gap-0.5">
                  All tasks <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              {chartData.length === 0 ? (
                <div className="flex h-52 items-center justify-center text-xs text-[#6B7280]">
                  No tasks created yet. Create tasks from an accepted work assignment.
                </div>
              ) : (
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
                      <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#6B7280' }} axisLine={false} tickLine={false} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#6B7280' }} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #E5E7EB', fontSize: 12 }} />
                      <Bar dataKey="count" fill="#172554" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>

            <Card>
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-sm font-semibold text-[#111827]">Assigned Work Packages</h2>
                  <p className="text-xs text-[#6B7280]">Work assigned to you by Managers</p>
                </div>
                <Link to="/leader/work" className="text-xs font-medium text-[#2563EB] hover:underline">
                  View all ({assignedWork.length})
                </Link>
              </div>
              {assignedWork.length === 0 ? (
                <EmptyState
                  icon={<Briefcase className="h-5 w-5" />}
                  title="No assigned work packages"
                  description="When a Manager creates, assigns, or publishes work for you, it will appear here immediately."
                />
              ) : (
                <div className="space-y-3">
                  {assignedWork.slice(0, 6).map((w) => (
                    <div
                      key={w.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-[#E5E7EB] p-3.5 transition hover:bg-[#F7F8FA]/60"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-semibold text-[#6B7280]">WRK-{w.id}</span>
                          <StatusBadge status={w.status} />
                          {w.priority && <StatusBadge status={w.priority} />}
                        </div>
                        <p className="mt-1 font-semibold text-[#111827] truncate">{w.title}</p>
                        {w.description && <p className="mt-0.5 line-clamp-1 text-xs text-[#6B7280]">{w.description}</p>}
                        <p className="mt-1 text-xs text-[#6B7280]">
                          Project #{w.project_id} · Due {formatDate(w.deadline)}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {w.status === 'published' && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleQuickStatusUpdate(w.id, 'accepted')}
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
                        {w.status === 'accepted' && (
                          <Link
                            to="/leader/tasks"
                            className="inline-flex items-center gap-1 rounded-xl bg-[#172554] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1e3a8a]"
                          >
                            <ClipboardList className="h-3.5 w-3.5" />
                            Create Tasks
                          </Link>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>

          <div className="space-y-6 xl:col-span-4">
            {/* Team Members & Roles Section */}
            <Card>
              <div className="flex items-center justify-between mb-3.5">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-[#2563EB]" />
                  <div>
                    <h2 className="text-sm font-semibold text-[#111827]">Team Members & Roles</h2>
                    <p className="text-[11px] text-[#6B7280]">
                      {teamMembers.length} active assignable employees
                    </p>
                  </div>
                </div>
                <Link
                  to="/leader/tasks"
                  className="rounded-lg bg-[#172554] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#1e3a8a] transition"
                >
                  + Assign Task
                </Link>
              </div>

              {teamMembers.length === 0 ? (
                <p className="py-4 text-center text-xs text-[#6B7280]">No team members found.</p>
              ) : (
                <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                  {teamMembers.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between rounded-xl border border-[#E5E7EB] p-2.5 hover:bg-[#F8FAFC] transition"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#172554] to-[#2563EB] text-xs font-bold text-white shadow-xs">
                          {m.full_name.slice(0, 2).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#111827] truncate">
                            {m.full_name}
                          </p>
                          <p className="text-[10px] text-[#6B7280] truncate">
                            {m.email} · {m.team_name || 'Associate'}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="rounded-md bg-blue-50 px-2 py-0.5 text-[10px] font-bold uppercase text-[#2563EB]">
                          {m.role === 'employee' ? 'Associate' : m.role}
                        </span>
                        <Link
                          to={`/leader/tasks?assignee=${m.id}`}
                          className="rounded-lg border border-[#E5E7EB] bg-white px-2 py-1 text-[11px] font-semibold text-[#172554] hover:bg-slate-50 transition"
                          title="Assign task to this member"
                        >
                          Assign
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-[#F59E0B]" />
                  <h2 className="text-sm font-semibold text-[#111827]">Awaiting Review</h2>
                </div>
                <Link to="/leader/tasks" className="text-xs font-medium text-[#2563EB] hover:underline">
                  Review
                </Link>
              </div>
              {pendingReviewTasks.length === 0 ? (
                <p className="py-4 text-center text-xs text-[#6B7280]">No tasks waiting for review.</p>
              ) : (
                <div className="space-y-2.5">
                  {pendingReviewTasks.slice(0, 5).map((t) => (
                    <Link
                      key={t.id}
                      to="/leader/tasks"
                      className="block rounded-xl border border-[#E5E7EB] p-3 hover:bg-[#F7F8FA]"
                    >
                      <p className="text-xs font-semibold text-[#111827]">{t.title}</p>
                      <p className="mt-1 text-[11px] text-[#6B7280]">100% submitted · Due {formatDate(t.deadline)}</p>
                    </Link>
                  ))}
                </div>
              )}
            </Card>

            <Card>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-[#16A34A]" />
                  <h2 className="text-sm font-semibold text-[#111827]">Upcoming Meetings</h2>
                </div>
                <Link to="/leader/meetings" className="text-xs font-medium text-[#2563EB] hover:underline">
                  All
                </Link>
              </div>
              {meetings.length === 0 ? (
                <p className="py-4 text-center text-xs text-[#6B7280]">No meetings scheduled.</p>
              ) : (
                <div className="space-y-2.5">
                  {meetings.slice(0, 4).map((m) => (
                    <div key={m.id} className="rounded-xl border border-[#E5E7EB] p-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-[#111827] truncate">{m.title}</p>
                        <StatusBadge status={m.status} />
                      </div>
                      <p className="mt-1 text-[11px] text-[#6B7280]">{formatDateTime(m.scheduled_at)}</p>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      </div>

      {/* Leader Clarify / Reject Modal */}
      <Modal
        open={Boolean(reasonModal)}
        onClose={() => setReasonModal(null)}
        title={reasonModal?.status === 'rejected' ? 'Reject Work Assignment' : 'Request Clarification'}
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
                reasonModal && handleQuickStatusUpdate(reasonModal.work.id, reasonModal.status, reasonText)
              }
              className="rounded-xl bg-[#172554] px-4 py-2 text-sm font-semibold text-white"
            >
              Submit
            </button>
          </div>
        </div>
      </Modal>
    </AppLayout>
  );
}
