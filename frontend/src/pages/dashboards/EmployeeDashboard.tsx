import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertOctagon,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  FolderKanban,
} from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { meetingsApi, projectsApi, tasksApi } from '../../api/services';
import { getErrorMessage } from '../../api/client';
import type { MeetingOut, ProjectOut, TaskOut } from '../../types/api';
import { formatDate, formatDateTime, formatStatusLabel } from '../../utils/format';
import { AppLayout } from '../../components/layout/AppLayout';
import { AlertBanner, Card, EmptyState, KpiCard, Skeleton } from '../../components/ui/Primitives';
import { StatusBadge } from '../../components/ui/StatusBadge';

const COLORS = ['#2563EB', '#16A34A', '#F59E0B', '#DC2626', '#6B7280'];

export function EmployeeDashboard() {
  const [tasks, setTasks] = useState<TaskOut[]>([]);
  const [meetings, setMeetings] = useState<MeetingOut[]>([]);
  const [projects, setProjects] = useState<ProjectOut[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([tasksApi.list(), meetingsApi.list(), projectsApi.list()])
      .then(([tsk, mtg, proj]) => {
        if (!active) return;
        setTasks(tsk);
        setMeetings(mtg);
        setProjects(proj);
      })
      .catch((err) => {
        if (active) setError(getErrorMessage(err, 'Failed to load workspace'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const stats = useMemo(() => {
    const completed = tasks.filter((t) => t.status === 'completed').length;
    const blocked = tasks.filter((t) => t.status === 'blocked').length;
    const inProgress = tasks.filter((t) => t.status === 'in_progress' || t.status === 'acknowledged').length;
    const avgPct =
      tasks.length > 0 ? Math.round(tasks.reduce((sum, t) => sum + t.progress_pct, 0) / tasks.length) : 0;
    return { completed, blocked, inProgress, avgPct };
  }, [tasks]);

  const statusData = useMemo(() => {
    const map: Record<string, number> = {};
    tasks.forEach((t) => {
      map[t.status] = (map[t.status] || 0) + 1;
    });
    return Object.entries(map).map(([k, v]) => ({ name: formatStatusLabel(k), value: v }));
  }, [tasks]);

  return (
    <AppLayout
      title="My Workspace"
      subtitle="Track your assigned tasks, report progress or blockers, and stay aligned with project decisions."
      actions={
        <Link
          to="/employee/tasks"
          className="rounded-xl bg-[#172554] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1e3a8a]"
        >
          Open My Tasks
        </Link>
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
              label="Assigned Tasks"
              value={tasks.length}
              subtext={`${stats.avgPct}% average progress`}
              icon={<ClipboardList className="h-5 w-5" />}
              accentColor="bg-[#172554]/10 text-[#172554]"
            />
            <KpiCard
              label="Active Work"
              value={stats.inProgress}
              subtext="Acknowledged & in progress"
              icon={<Clock className="h-5 w-5" />}
              accentColor="bg-blue-50 text-[#2563EB]"
            />
            <KpiCard
              label="Completed"
              value={stats.completed}
              subtext="Approved deliverables"
              icon={<CheckCircle2 className="h-5 w-5" />}
              accentColor="bg-green-50 text-[#16A34A]"
            />
            <KpiCard
              label="Blocked"
              value={stats.blocked}
              subtext={stats.blocked > 0 ? 'Flagged to team leader' : 'Clear runway'}
              icon={<AlertOctagon className="h-5 w-5" />}
              accentColor={stats.blocked > 0 ? 'bg-red-50 text-[#DC2626]' : 'bg-slate-100 text-[#6B7280]'}
            />
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <div className="space-y-6 xl:col-span-8">
            <Card>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-semibold text-[#111827]">Priority Task Queue</h2>
                <Link to="/employee/tasks" className="text-xs font-medium text-[#2563EB] hover:underline">
                  Manage tasks
                </Link>
              </div>
              {tasks.length === 0 ? (
                <EmptyState
                  icon={<ClipboardList className="h-5 w-5" />}
                  title="No tasks assigned yet"
                  description="Tasks assigned to you by your Team Leader will show up here."
                />
              ) : (
                <div className="space-y-3">
                  {tasks.slice(0, 6).map((t) => (
                    <div key={t.id} className="rounded-xl border border-[#E5E7EB] p-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-[#111827]">{t.title}</p>
                        <StatusBadge status={t.status} />
                      </div>
                      <div className="mt-2.5 flex items-center gap-3">
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-[#2563EB] transition-all"
                            style={{ width: `${t.progress_pct}%` }}
                          />
                        </div>
                        <span className="text-xs font-semibold text-[#111827] w-9 text-right">
                          {t.progress_pct}%
                        </span>
                      </div>
                      <p className="mt-1.5 text-[11px] text-[#6B7280]">
                        Deadline: {formatDate(t.deadline)}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>

          <div className="space-y-6 xl:col-span-4">
            <Card>
              <h2 className="text-sm font-semibold text-[#111827] mb-3">Task Status Mix</h2>
              {statusData.length === 0 ? (
                <p className="py-8 text-center text-xs text-[#6B7280]">No task data available.</p>
              ) : (
                <div className="h-48 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={statusData} dataKey="value" nameKey="name" innerRadius={40} outerRadius={68} paddingAngle={3}>
                        {statusData.map((_, i) => (
                          <Cell key={i} fill={COLORS[i % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #E5E7EB', fontSize: 12 }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>

            <Card>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-[#16A34A]" />
                  <h2 className="text-sm font-semibold text-[#111827]">My Meetings</h2>
                </div>
                <Link to="/employee/meetings" className="text-xs font-medium text-[#2563EB] hover:underline">
                  RSVP
                </Link>
              </div>
              {meetings.length === 0 ? (
                <p className="py-4 text-center text-xs text-[#6B7280]">No meetings invited.</p>
              ) : (
                <div className="space-y-2.5">
                  {meetings.slice(0, 4).map((m) => (
                    <div key={m.id} className="rounded-xl border border-[#E5E7EB] p-3">
                      <p className="text-xs font-semibold text-[#111827]">{m.title}</p>
                      <p className="mt-1 text-[11px] text-[#6B7280]">{formatDateTime(m.scheduled_at)}</p>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <FolderKanban className="h-4 w-4 text-[#172554]" />
                  <h2 className="text-sm font-semibold text-[#111827]">Active Projects</h2>
                </div>
                <Link to="/employee/projects" className="text-xs font-medium text-[#2563EB] hover:underline">
                  All
                </Link>
              </div>
              <p className="text-xs text-[#6B7280]">
                {projects.filter((p) => p.status === 'active').length} active of {projects.length} total projects
              </p>
            </Card>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
