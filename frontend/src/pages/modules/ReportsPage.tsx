import { useEffect, useState } from 'react';
import { BarChart3, CheckCircle2, FolderKanban } from 'lucide-react';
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
import { projectsApi, reportsApi } from '../../api/services';
import { getErrorMessage } from '../../api/client';
import type { ProjectOut, ProjectReport, ReportsOverview } from '../../types/api';
import { formatStatusLabel } from '../../utils/format';
import { AppLayout } from '../../components/layout/AppLayout';
import { AlertBanner, Card, KpiCard, Skeleton } from '../../components/ui/Primitives';
import { StatusBadge } from '../../components/ui/StatusBadge';

const COLORS = ['#172554', '#2563EB', '#84CC16', '#16A34A', '#F59E0B', '#DC2626', '#6B7280'];

export function ReportsPage() {
  const [overview, setOverview] = useState<ReportsOverview | null>(null);
  const [projects, setProjects] = useState<ProjectOut[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [projectReport, setProjectReport] = useState<ProjectReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([reportsApi.overview(), projectsApi.list()])
      .then(([ov, proj]) => {
        setOverview(ov);
        setProjects(proj);
        if (proj.length > 0) {
          setSelectedProjectId(String(proj[0].id));
        }
      })
      .catch((err) => setError(getErrorMessage(err, 'Failed to load reports')))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!selectedProjectId) return;
    reportsApi
      .project(Number(selectedProjectId))
      .then(setProjectReport)
      .catch((err) => setError(getErrorMessage(err, 'Failed to load project report')));
  }, [selectedProjectId]);

  const taskBreakdown = projectReport
    ? Object.entries(projectReport.tasks_by_status).map(([status, count]) => ({
        name: formatStatusLabel(status),
        count,
      }))
    : [];

  return (
    <AppLayout
      title="Analytics & Reports"
      subtitle="Organization-wide operational telemetry and project delivery breakdowns."
      breadcrumbs={[{ label: 'Reports' }]}
    >
      <div className="space-y-6">
        {error && <AlertBanner type="error" message={error} onClose={() => setError(null)} />}

        {loading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <Card key={i}>
                <Skeleton className="h-4 w-24" />
                <Skeleton className="mt-3 h-8 w-16" />
              </Card>
            ))}
          </div>
        ) : overview ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <KpiCard
              label="Active Portfolio"
              value={`${overview.active_projects} / ${overview.total_projects}`}
              subtext="Active vs total projects"
              icon={<FolderKanban className="h-5 w-5" />}
            />
            <KpiCard
              label="Task Completion"
              value={
                overview.total_tasks > 0
                  ? `${Math.round((overview.tasks_completed / overview.total_tasks) * 100)}%`
                  : '0%'
              }
              subtext={`${overview.tasks_completed} of ${overview.total_tasks} completed`}
              icon={<CheckCircle2 className="h-5 w-5" />}
              accentColor="bg-green-50 text-[#16A34A]"
            />
            <KpiCard
              label="Work Assignments"
              value={overview.total_work_assignments}
              subtext={`${overview.tasks_blocked} blocked tasks across org`}
              icon={<BarChart3 className="h-5 w-5" />}
              accentColor="bg-[#172554]/10 text-[#172554]"
            />
          </div>
        ) : null}

        <Card>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E5E7EB] pb-4">
            <div>
              <h2 className="text-base font-bold text-[#111827]">Project Deep-Dive Report</h2>
              <p className="text-xs text-[#6B7280]">Powered by GET /api/reports/project/{'{project_id}'}</p>
            </div>
            <select
              value={selectedProjectId}
              onChange={(e) => setSelectedProjectId(e.target.value)}
              className="h-10 rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] px-3.5 text-sm font-medium"
            >
              {projects.length === 0 && <option value="">No projects available</option>}
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  #{p.id} — {p.title}
                </option>
              ))}
            </select>
          </div>

          {projectReport ? (
            <div className="mt-5 space-y-6">
              <div className="flex flex-wrap items-center gap-4">
                <StatusBadge status={projectReport.status} />
                <span className="text-xs text-[#6B7280]">
                  Work Assignments: <strong className="text-[#111827]">{projectReport.total_work_assignments}</strong>
                </span>
                <span className="text-xs text-[#6B7280]">
                  Total Tasks: <strong className="text-[#111827]">{projectReport.total_tasks}</strong>
                </span>
                <span className="text-xs text-[#6B7280]">
                  Average Progress: <strong className="text-[#16A34A]">{projectReport.avg_progress_pct}%</strong>
                </span>
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={taskBreakdown} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
                      <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#6B7280' }} axisLine={false} tickLine={false} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#6B7280' }} axisLine={false} tickLine={false} />
                      <Tooltip />
                      <Bar dataKey="count" fill="#2563EB" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={taskBreakdown.filter((d) => d.count > 0)}
                        dataKey="count"
                        nameKey="name"
                        innerRadius={50}
                        outerRadius={82}
                        paddingAngle={3}
                      >
                        {taskBreakdown.map((_, idx) => (
                          <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          ) : (
            <p className="py-10 text-center text-xs text-[#6B7280]">
              Select a project to inspect detailed task metrics.
            </p>
          )}
        </Card>
      </div>
    </AppLayout>
  );
}
