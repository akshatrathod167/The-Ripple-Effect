import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertOctagon,
  ArrowUpRight,
  Briefcase,
  Calendar,
  CheckCircle2,
  FolderKanban,
  GitBranch,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  auditApi,
  decisionsApi,
  meetingsApi,
  projectsApi,
  reportsApi,
  tasksApi,
} from '../../api/services';
import { getErrorMessage } from '../../api/client';
import type {
  AuditLogOut,
  DecisionOut,
  MeetingOut,
  ProjectOut,
  ReportsOverview,
  TaskOut,
} from '../../types/api';
import { formatDate, formatDateTime, formatStatusLabel } from '../../utils/format';
import { AppLayout } from '../../components/layout/AppLayout';
import { AlertBanner, Card, EmptyState, KpiCard, Skeleton } from '../../components/ui/Primitives';
import { StatusBadge } from '../../components/ui/StatusBadge';

const PIE_COLORS = ['#172554', '#2563EB', '#84CC16', '#F59E0B', '#DC2626'];

export function ManagerDashboard() {
  const [overview, setOverview] = useState<ReportsOverview | null>(null);
  const [projects, setProjects] = useState<ProjectOut[]>([]);
  const [tasks, setTasks] = useState<TaskOut[]>([]);
  const [decisions, setDecisions] = useState<DecisionOut[]>([]);
  const [meetings, setMeetings] = useState<MeetingOut[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogOut[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      reportsApi.overview(),
      projectsApi.list(),
      tasksApi.list(),
      decisionsApi.list(),
      meetingsApi.list(),
      auditApi.list({ limit: 6 }),
    ])
      .then(([ov, proj, tsk, dec, mtg, aud]) => {
        if (!active) return;
        setOverview(ov);
        setProjects(proj);
        setTasks(tsk);
        setDecisions(dec);
        setMeetings(mtg);
        setAuditLogs(aud);
      })
      .catch((err) => {
        if (active) setError(getErrorMessage(err, 'Failed to load manager overview'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredProjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        (p.description ?? '').toLowerCase().includes(q) ||
        p.status.toLowerCase().includes(q)
    );
  }, [projects, search]);

  const taskStatusData = useMemo(() => {
    const counts: Record<string, number> = {};
    tasks.forEach((t) => {
      counts[t.status] = (counts[t.status] || 0) + 1;
    });
    return Object.entries(counts).map(([status, count]) => ({
      name: formatStatusLabel(status),
      count,
    }));
  }, [tasks]);

  const projectStatusData = useMemo(() => {
    const counts: Record<string, number> = {};
    projects.forEach((p) => {
      counts[p.status] = (counts[p.status] || 0) + 1;
    });
    return Object.entries(counts).map(([status, value]) => ({
      name: formatStatusLabel(status),
      value,
    }));
  }, [projects]);

  const upcomingMeetings = useMemo(
    () =>
      meetings
        .filter((m) => m.status === 'scheduled')
        .sort((a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime())
        .slice(0, 4),
    [meetings]
  );

  const pendingDecisions = useMemo(
    () => decisions.filter((d) => d.status === 'pending_approval' || d.status === 'draft').slice(0, 4),
    [decisions]
  );

  const completionPct =
    overview && overview.total_tasks > 0
      ? Math.round((overview.tasks_completed / overview.total_tasks) * 100)
      : 0;

  return (
    <AppLayout
      title="Operations Overview"
      subtitle="Enterprise portfolio health, execution progress, and decision-impact governance."
      searchQuery={search}
      onSearchChange={setSearch}
      actions={
        <>
          <Link
            to="/manager/projects"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2 text-xs font-semibold text-[#111827] transition hover:bg-slate-50"
          >
            Manage Projects
          </Link>
          <Link
            to="/manager/decisions"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#172554] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#1e3a8a]"
          >
            <GitBranch className="h-3.5 w-3.5" />
            Analyze Decision Impact
          </Link>
        </>
      }
    >
      <div className="space-y-6">
        {error && <AlertBanner type="error" message={error} onClose={() => setError(null)} />}

        {/* Top KPI Row */}
        {loading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <Card key={i}>
                <Skeleton className="h-4 w-24" />
                <Skeleton className="mt-3 h-8 w-16" />
                <Skeleton className="mt-2 h-3 w-32" />
              </Card>
            ))}
          </div>
        ) : overview ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard
              label="Projects"
              value={overview.total_projects}
              subtext={`${overview.active_projects} active · ${overview.total_work_assignments} work packages`}
              icon={<FolderKanban className="h-5 w-5" />}
              accentColor="bg-[#172554]/10 text-[#172554]"
            />
            <KpiCard
              label="Total Tasks"
              value={overview.total_tasks}
              subtext={`${completionPct}% completion rate (${overview.tasks_completed} done)`}
              icon={<CheckCircle2 className="h-5 w-5" />}
              accentColor="bg-green-50 text-[#16A34A]"
            />
            <KpiCard
              label="Blocked Tasks"
              value={overview.tasks_blocked}
              subtext={overview.tasks_blocked > 0 ? 'Requires leader intervention' : 'No active blockers'}
              icon={<AlertOctagon className="h-5 w-5" />}
              accentColor={
                overview.tasks_blocked > 0
                  ? 'bg-red-50 text-[#DC2626]'
                  : 'bg-slate-100 text-[#6B7280]'
              }
            />
            <KpiCard
              label="Organization Users"
              value={overview.total_users}
              subtext={`${overview.total_work_assignments} total work assignments`}
              icon={<Users className="h-5 w-5" />}
              accentColor="bg-blue-50 text-[#2563EB]"
            />
          </div>
        ) : null}

        {/* Main 12-Column Grid inspired by Reference 1 */}
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          {/* Left 8 Columns: Charts + Projects Table */}
          <div className="space-y-6 xl:col-span-8">
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              <Card>
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="text-sm font-semibold text-[#111827]">Task Execution Breakdown</h2>
                    <p className="text-xs text-[#6B7280]">Live distribution across all task statuses</p>
                  </div>
                  <Link
                    to="/manager/reports"
                    className="text-xs font-medium text-[#2563EB] hover:underline flex items-center gap-0.5"
                  >
                    Reports <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
                {taskStatusData.length === 0 ? (
                  <div className="flex h-52 items-center justify-center text-xs text-[#6B7280]">
                    No tasks recorded yet.
                  </div>
                ) : (
                  <div className="h-56 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={taskStatusData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
                        <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#6B7280' }} axisLine={false} tickLine={false} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#6B7280' }} axisLine={false} tickLine={false} />
                        <Tooltip
                          contentStyle={{
                            borderRadius: 12,
                            border: '1px solid #E5E7EB',
                            fontSize: 12,
                          }}
                        />
                        <Bar dataKey="count" fill="#2563EB" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </Card>

              <Card>
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="text-sm font-semibold text-[#111827]">Portfolio Status Mix</h2>
                    <p className="text-xs text-[#6B7280]">Projects grouped by lifecycle state</p>
                  </div>
                  <span className="rounded-full bg-lime-100 px-2.5 py-0.5 text-[11px] font-semibold text-[#3F6212]">
                    {projects.length} total
                  </span>
                </div>
                {projectStatusData.length === 0 ? (
                  <div className="flex h-52 items-center justify-center text-xs text-[#6B7280]">
                    No projects created yet.
                  </div>
                ) : (
                  <div className="h-56 w-full flex items-center">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={projectStatusData}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={48}
                          outerRadius={78}
                          paddingAngle={3}
                        >
                          {projectStatusData.map((_, idx) => (
                            <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={{
                            borderRadius: 12,
                            border: '1px solid #E5E7EB',
                            fontSize: 12,
                          }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="space-y-1.5 pr-2 shrink-0">
                      {projectStatusData.map((entry, idx) => (
                        <div key={entry.name} className="flex items-center gap-2 text-xs">
                          <span
                            className="h-2.5 w-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                          />
                          <span className="text-[#6B7280]">{entry.name}</span>
                          <span className="font-semibold text-[#111827]">{entry.value}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </Card>
            </div>

            {/* Projects Overview Table */}
            <Card padding="p-0" className="overflow-hidden">
              <div className="flex items-center justify-between border-b border-[#E5E7EB] px-5 py-4">
                <div>
                  <h2 className="text-sm font-semibold text-[#111827]">Project Overview</h2>
                  <p className="text-xs text-[#6B7280]">Active and planned enterprise initiatives</p>
                </div>
                <Link
                  to="/manager/projects"
                  className="inline-flex items-center gap-1 rounded-xl bg-[#F7F8FA] px-3 py-1.5 text-xs font-semibold text-[#172554] transition hover:bg-slate-200/70"
                >
                  View all <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {loading ? (
                <div className="p-5 space-y-3">
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ) : filteredProjects.length === 0 ? (
                <div className="p-6">
                  <EmptyState
                    icon={<Briefcase className="h-5 w-5" />}
                    title="No matching projects"
                    description="Create a project or adjust your search filter."
                  />
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-[#F7F8FA] text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
                      <tr>
                        <th className="px-5 py-3">Project</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Start Date</th>
                        <th className="px-5 py-3">End Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E7EB]">
                      {filteredProjects.slice(0, 6).map((p) => (
                        <tr key={p.id} className="transition hover:bg-[#F7F8FA]/70">
                          <td className="px-5 py-3.5">
                            <Link
                              to="/manager/projects"
                              className="font-semibold text-[#111827] hover:text-[#2563EB]"
                            >
                              {p.title}
                            </Link>
                            {p.description && (
                              <p className="mt-0.5 line-clamp-1 text-xs text-[#6B7280]">{p.description}</p>
                            )}
                          </td>
                          <td className="px-4 py-3.5">
                            <StatusBadge status={p.status} />
                          </td>
                          <td className="px-4 py-3.5 text-xs text-[#6B7280]">{formatDate(p.start_date)}</td>
                          <td className="px-5 py-3.5 text-xs text-[#6B7280]">{formatDate(p.end_date)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          </div>

          {/* Right 4 Columns: Information Panels */}
          <div className="space-y-6 xl:col-span-4">
            {/* Decisions Queue */}
            <Card>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <GitBranch className="h-4 w-4 text-[#2563EB]" />
                  <h2 className="text-sm font-semibold text-[#111827]">Decision Governance</h2>
                </div>
                <Link to="/manager/decisions" className="text-xs font-medium text-[#2563EB] hover:underline">
                  Manage
                </Link>
              </div>
              {pendingDecisions.length === 0 ? (
                <p className="text-xs text-[#6B7280] py-4 text-center">No draft or pending decisions.</p>
              ) : (
                <div className="space-y-2.5">
                  {pendingDecisions.map((d) => (
                    <Link
                      key={d.id}
                      to="/manager/decisions"
                      className="block rounded-xl border border-[#E5E7EB] p-3 transition hover:border-[#2563EB]/40 hover:bg-[#F7F8FA]"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-semibold text-[#111827] line-clamp-1">{d.title}</p>
                        <StatusBadge status={d.status} />
                      </div>
                      <p className="mt-1 text-[11px] text-[#6B7280]">
                        Created {formatDate(d.created_at)}
                      </p>
                    </Link>
                  ))}
                </div>
              )}
            </Card>

            {/* Upcoming Meetings */}
            <Card>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-[#16A34A]" />
                  <h2 className="text-sm font-semibold text-[#111827]">Upcoming Meetings</h2>
                </div>
                <Link to="/manager/meetings" className="text-xs font-medium text-[#2563EB] hover:underline">
                  Calendar
                </Link>
              </div>
              {upcomingMeetings.length === 0 ? (
                <p className="text-xs text-[#6B7280] py-4 text-center">No scheduled meetings.</p>
              ) : (
                <div className="space-y-2.5">
                  {upcomingMeetings.map((m) => (
                    <div key={m.id} className="rounded-xl border border-[#E5E7EB] p-3">
                      <p className="text-xs font-semibold text-[#111827]">{m.title}</p>
                      <p className="mt-1 text-[11px] text-[#6B7280]">
                        {formatDateTime(m.scheduled_at)} · {m.duration_minutes} min
                      </p>
                      {(m.location || m.meeting_link) && (
                        <p className="mt-0.5 truncate text-[11px] text-[#2563EB]">
                          {m.location || m.meeting_link}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </Card>

            {/* Recent Audit Activity */}
            <Card>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-[#172554]" />
                  <h2 className="text-sm font-semibold text-[#111827]">Recent Audit Trail</h2>
                </div>
                <Link to="/manager/audit" className="text-xs font-medium text-[#2563EB] hover:underline">
                  Full log
                </Link>
              </div>
              {auditLogs.length === 0 ? (
                <p className="text-xs text-[#6B7280] py-4 text-center">No audit events yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {auditLogs.map((log) => (
                    <div key={log.id} className="flex items-start justify-between gap-2 border-b border-[#E5E7EB] pb-2.5 last:border-0 last:pb-0">
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-[#111827] truncate">
                          {formatStatusLabel(log.action)}
                        </p>
                        <p className="text-[11px] text-[#6B7280]">
                          {log.entity_type || 'System'} {log.entity_id ? `#${log.entity_id}` : ''} · Actor #{log.actor_id ?? '—'}
                        </p>
                      </div>
                      <span className="shrink-0 text-[10px] text-slate-400">
                        {formatDate(log.created_at)}
                      </span>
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
