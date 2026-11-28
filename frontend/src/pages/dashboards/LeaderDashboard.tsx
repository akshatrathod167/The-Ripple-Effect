import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUpRight,
  Briefcase,
  Calendar,
  CheckCircle2,
  ClipboardList,
  TrendingUp,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { meetingsApi, reportsApi, tasksApi, workApi } from '../../api/services';
import { getErrorMessage } from '../../api/client';
import type { MeetingOut, TaskOut, TeamReport, WorkOut } from '../../types/api';
import { formatDate, formatDateTime, formatStatusLabel } from '../../utils/format';
import { AppLayout } from '../../components/layout/AppLayout';
import { AlertBanner, Card, EmptyState, KpiCard, Skeleton } from '../../components/ui/Primitives';
import { StatusBadge } from '../../components/ui/StatusBadge';

export function LeaderDashboard() {
  const [report, setReport] = useState<TeamReport | null>(null);
  const [works, setWorks] = useState<WorkOut[]>([]);
  const [tasks, setTasks] = useState<TaskOut[]>([]);
  const [meetings, setMeetings] = useState<MeetingOut[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([reportsApi.myTeam(), workApi.list(), tasksApi.list(), meetingsApi.list()])
      .then(([rep, wrk, tsk, mtg]) => {
        if (!active) return;
        setReport(rep);
        setWorks(wrk);
        setTasks(tsk);
        setMeetings(mtg);
      })
      .catch((err) => {
        if (active) setError(getErrorMessage(err, 'Failed to load team leader workspace'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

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

  const incomingWork = useMemo(
    () => works.filter((w) => w.status === 'published' || w.status === 'accepted'),
    [works]
  );

  return (
    <AppLayout
      title="Team Leader Dashboard"
      subtitle="Monitor assigned work packages, decompose deliverables into tasks, and review team progress."
      actions={
        <>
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
              value={works.length}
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
                <h2 className="text-sm font-semibold text-[#111827]">Assigned Work Packages</h2>
                <Link to="/leader/work" className="text-xs font-medium text-[#2563EB] hover:underline">
                  View all
                </Link>
              </div>
              {incomingWork.length === 0 ? (
                <EmptyState
                  icon={<Briefcase className="h-5 w-5" />}
                  title="No active work assignments"
                  description="Published work assigned to you by a Manager will appear here."
                />
              ) : (
                <div className="space-y-3">
                  {incomingWork.slice(0, 5).map((w) => (
                    <div
                      key={w.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-[#E5E7EB] p-3.5"
                    >
                      <div>
                        <p className="text-sm font-semibold text-[#111827]">{w.title}</p>
                        <p className="mt-0.5 text-xs text-[#6B7280]">
                          Project #{w.project_id} · Due {formatDate(w.deadline)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {w.priority && <StatusBadge status={w.priority} />}
                        <StatusBadge status={w.status} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>

          <div className="space-y-6 xl:col-span-4">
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
    </AppLayout>
  );
}
