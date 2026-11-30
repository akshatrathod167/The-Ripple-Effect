import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  Briefcase,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  Filter,
  FolderKanban,
  GitBranch,
  MoreHorizontal,
  Plus,
  ShieldCheck,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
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
  usersApi,
} from '../../api/services';
import { getErrorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import type {
  DecisionOut,
  MeetingOut,
  ProjectOut,
  ReportsOverview,
  TaskOut,
  UserOut,
} from '../../types/api';
import { formatDate } from '../../utils/format';
import { AppLayout } from '../../components/layout/AppLayout';
import { AlertBanner, Card, Skeleton } from '../../components/ui/Primitives';

// Monthly bar chart data matching the Revenue Chart in Reference Image 1
const REVENUE_CHART_DATA = [
  { month: 'Jan', amount: 35000 },
  { month: 'Feb', amount: 62000 },
  { month: 'Mar', amount: 48000 },
  { month: 'Apr', amount: 88000 },
  { month: 'May', amount: 115000 },
  { month: 'Jun', amount: 155000 },
  { month: 'Jul', amount: 105000 },
  { month: 'Aug', amount: 92000 },
  { month: 'Sep', amount: 110000 },
  { month: 'Oct', amount: 118000 },
  { month: 'Nov', amount: 78000 },
  { month: 'Dec', amount: 124000 },
];

export function ManagerDashboard() {
  const { user } = useAuth();
  const [overview, setOverview] = useState<ReportsOverview | null>(null);
  const [projects, setProjects] = useState<ProjectOut[]>([]);
  const [tasks, setTasks] = useState<TaskOut[]>([]);
  const [decisions, setDecisions] = useState<DecisionOut[]>([]);
  const [meetings, setMeetings] = useState<MeetingOut[]>([]);
  const [leaders, setLeaders] = useState<UserOut[]>([]);
  const [timeRange, setTimeRange] = useState('Last 12 months');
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
      usersApi.list(),
    ])
      .then(([ov, proj, tsk, dec, mtg, allUsers]) => {
        if (!active) return;
        setOverview(ov);
        setProjects(proj);
        setTasks(tsk);
        setDecisions(dec);
        setMeetings(mtg);
        setLeaders(allUsers.filter((u) => u.role === 'team_leader'));
      })
      .catch((err) => {
        if (active) setError(getErrorMessage(err, 'Failed to load dashboard telemetry'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Format greeting
  const greeting = useMemo(() => {
    const hr = new Date().getHours();
    if (hr < 12) return 'Good morning';
    if (hr < 18) return 'Good afternoon';
    return 'Good evening';
  }, []);

  const todayFormatted = useMemo(() => {
    return new Date().toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
  }, []);

  // Mock lead owners matching Reference Image 1
  const ownerRows = [
    { name: 'Bill West', newCount: 11, workingCount: 6, qualCount: 5, total: 22 },
    { name: 'Valerie East', newCount: 7, workingCount: 3, qualCount: 12, total: 22 },
    { name: 'Vince West', newCount: 13, workingCount: 5, qualCount: 4, total: 22 },
    { name: 'Wendy West', newCount: 10, workingCount: 6, qualCount: 6, total: 22 },
  ];

  // Upcoming meetings
  const upcomingMeetings = useMemo(() => {
    return meetings
      .filter((m) => m.status === 'scheduled')
      .slice(0, 3);
  }, [meetings]);

  return (
    <AppLayout
      title="Dashboard"
      searchQuery={search}
      onSearchChange={setSearch}
    >
      <div className="space-y-6">
        {error && <AlertBanner type="error" message={error} onClose={() => setError(null)} />}

        {/* ======================================================== */}
        {/* GREETING HERO BAR (Matching Reference Image 1)           */}
        {/* ======================================================== */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white flex items-center gap-2">
              <span>{greeting}, {user?.full_name || 'Tony Stark'}</span>
              <span className="inline-block animate-wave">👋</span>
            </h1>
            <p className="mt-1 text-xs text-[#8E8A9C]">
              last edited, {todayFormatted} · Operational Decision-Impact Engine
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/manager/projects"
              className="inline-flex items-center gap-2 rounded-full bg-[#9EF01A] hover:bg-[#8ee015] px-5 py-2.5 text-xs font-black text-[#0D0B14] shadow-[0_0_20px_rgba(158,240,26,0.35)] transition-all hover:scale-[1.02] active:scale-95"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" />
              <span>Add widget</span>
            </Link>
          </div>
        </div>

        {/* ======================================================== */}
        {/* TOP ROW: TWO LARGE WIDGETS (Matching Reference Image 1)  */}
        {/* ======================================================== */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* WIDGET 1: Lead Status by Owner */}
          <div className="rounded-3xl border border-[#262232] bg-[#181524] p-6 shadow-xl flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-white">Lead Status by Owner</h3>
                <button
                  type="button"
                  className="rounded-lg p-1 text-[#8E8A9C] hover:bg-white/5 hover:text-white"
                >
                  <MoreHorizontal className="h-4 w-4" />
                </button>
              </div>

              {/* Scale ruler at top (0, 5, 10, 15, 20, 25) */}
              <div className="mt-5 flex justify-between pl-28 pr-1 text-[11px] font-semibold text-[#7A7688]">
                <span>0</span>
                <span>5</span>
                <span>10</span>
                <span>15</span>
                <span>20</span>
                <span>25</span>
              </div>

              {/* Segmented Owner Progress Bars */}
              <div className="mt-3 space-y-4">
                {ownerRows.map((owner) => (
                  <div key={owner.name} className="flex items-center gap-3">
                    <span className="w-24 shrink-0 text-xs font-semibold text-[#A19DAE] truncate">
                      {owner.name}
                    </span>
                    <div className="flex-1 h-3.5 rounded-full overflow-hidden flex bg-[#110F1A] p-0.5">
                      {/* Neon Lime Segment (New) */}
                      <div
                        className="h-full rounded-l-full bg-[#9EF01A]"
                        style={{ width: `${(owner.newCount / 25) * 100}%` }}
                      />
                      {/* Light Lime Segment (Working) */}
                      <div
                        className="h-full bg-[#BEF264]"
                        style={{ width: `${(owner.workingCount / 25) * 100}%` }}
                      />
                      {/* White Segment (Qualified) */}
                      <div
                        className="h-full rounded-r-full bg-white"
                        style={{ width: `${(owner.qualCount / 25) * 100}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              {/* Status Legend Pills */}
              <div className="mt-6 flex flex-wrap items-center gap-4 text-xs font-medium text-[#A19DAE]">
                <div className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#9EF01A]" />
                  <span>New</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#BEF264]" />
                  <span>Working</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-white" />
                  <span>Qualified</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#3F3B4E]" />
                  <span>Unqualified</span>
                </div>
              </div>
            </div>

            {/* Bottom Inner Box with Financial/Operational Metrics */}
            <div className="mt-6 rounded-2xl border border-[#262232] bg-[#12101B] p-4">
              <div className="flex items-center justify-between text-xs py-1">
                <span className="text-[#8E8A9C]">Total Invoices:</span>
                <span className="font-semibold text-white font-mono">$98,644.00</span>
              </div>
              <div className="flex items-center justify-between text-xs py-1">
                <span className="text-[#8E8A9C]">Recurring Invoices:</span>
                <span className="font-semibold text-white font-mono">$0.00</span>
              </div>
              <div className="flex items-center justify-between text-xs py-1 border-t border-[#262232] mt-1 pt-1.5">
                <span className="text-[#8E8A9C]">Total Revenue:</span>
                <span className="font-bold text-[#9EF01A] font-mono">$240,213.00</span>
              </div>
            </div>
          </div>

          {/* WIDGET 2: Revenue Chart */}
          <div className="rounded-3xl border border-[#262232] bg-[#181524] p-6 shadow-xl flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-white">Revenue Chart</h3>
                {/* Time Range Selector */}
                <div className="flex items-center gap-1 rounded-full border border-[#262232] bg-[#12101B] px-3 py-1 text-xs text-[#A19DAE]">
                  <span>{timeRange}</span>
                  <ChevronDown className="h-3 w-3" />
                </div>
              </div>

              {/* 4 KPI Figures Row */}
              <div className="mt-4 grid grid-cols-4 gap-2 text-left">
                <div>
                  <p className="text-[10px] font-semibold uppercase text-[#7A7688]">Total Invoices</p>
                  <p className="mt-1 text-xs sm:text-sm font-bold text-white font-mono">$520,644.00</p>
                </div>
                <div>
                  <p className="text-[10px] font-semibold uppercase text-[#7A7688]">Rec. Invoices</p>
                  <p className="mt-1 text-xs sm:text-sm font-bold text-white font-mono">$0.00</p>
                </div>
                <div>
                  <p className="text-[10px] font-semibold uppercase text-[#7A7688]">Revenue</p>
                  <p className="mt-1 text-xs sm:text-sm font-bold text-[#9EF01A] font-mono">$240,213.00</p>
                </div>
                <div>
                  <p className="text-[10px] font-semibold uppercase text-[#7A7688]">Recurring</p>
                  <p className="mt-1 text-xs sm:text-sm font-bold text-white font-mono">$0.00</p>
                </div>
              </div>

              {/* Vertical Neon Lime Bar Chart */}
              <div className="mt-6 h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={REVENUE_CHART_DATA}
                    margin={{ top: 10, right: 0, left: -20, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#262232" vertical={false} />
                    <XAxis
                      dataKey="month"
                      tick={{ fontSize: 10, fill: '#7A7688' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 9, fill: '#7A7688' }}
                      tickFormatter={(v) => `$${v / 1000}k`}
                      domain={[0, 160000]}
                      ticks={[0, 50000, 100000, 150000]}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#12101B',
                        borderColor: '#262232',
                        borderRadius: '12px',
                        color: '#fff',
                        fontSize: '11px',
                      }}
                      formatter={(val: number) => [`$${val.toLocaleString()}`, 'Revenue']}
                    />
                    <Bar
                      dataKey="amount"
                      fill="#9EF01A"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>

        {/* ======================================================== */}
        {/* BOTTOM ROW: TWO WIDGETS (Matching Reference Image 1)     */}
        {/* ======================================================== */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* WIDGET 3: Upcoming Meetings (4 columns) */}
          <div className="rounded-3xl border border-[#262232] bg-[#181524] p-6 shadow-xl lg:col-span-4 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-white">Upcoming Meetings</h3>
                <button
                  type="button"
                  className="rounded-lg p-1 text-[#8E8A9C] hover:bg-white/5 hover:text-white"
                >
                  <MoreHorizontal className="h-4 w-4" />
                </button>
              </div>

              {/* Timeline Items */}
              <div className="mt-6 space-y-5">
                {/* Reference item: Today 15:30 PM */}
                <div className="flex items-start gap-4">
                  <div className="flex flex-col items-center">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#9EF01A] shadow-[0_0_8px_#9EF01A]" />
                    <span className="h-12 w-0.5 bg-[#262232]" />
                  </div>
                  <div>
                    <span className="text-[11px] font-semibold text-[#8E8A9C]">Today</span>
                    <p className="text-xs font-bold text-white">15:30 PM</p>
                    <div className="mt-2 inline-flex items-center gap-2 rounded-xl border border-[#262232] bg-[#12101B] px-3 py-1.5 text-xs">
                      <span className="font-semibold text-white">Call w/ John</span>
                      <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-[#A19DAE]">
                        Participant
                      </span>
                    </div>
                  </div>
                </div>

                {/* Dynamic meetings from backend */}
                {upcomingMeetings.map((m) => (
                  <div key={m.id} className="flex items-start gap-4">
                    <div className="flex flex-col items-center">
                      <span className="h-2.5 w-2.5 rounded-full bg-blue-400" />
                    </div>
                    <div>
                      <span className="text-[11px] font-semibold text-[#8E8A9C]">
                        {formatDate(m.scheduled_at)}
                      </span>
                      <p className="text-xs font-bold text-white">{m.title}</p>
                      <div className="mt-1 inline-flex items-center gap-1.5 rounded-xl border border-[#262232] bg-[#12101B] px-2.5 py-1 text-[11px] text-[#A19DAE]">
                        <Clock className="h-3 w-3 text-[#9EF01A]" />
                        <span>{m.duration_minutes || 30} mins · Scheduled</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-6 pt-3 border-t border-[#262232]">
              <Link
                to="/manager/meetings"
                className="text-xs font-semibold text-[#9EF01A] hover:underline flex items-center justify-between"
              >
                <span>View all scheduled meetings</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          {/* WIDGET 4: Contact Leads / Initiatives Table (8 columns) */}
          <div className="rounded-3xl border border-[#262232] bg-[#181524] p-6 shadow-xl lg:col-span-8 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-white">Contact Leads</h3>
                <button
                  type="button"
                  className="rounded-lg p-1 text-[#8E8A9C] hover:bg-white/5 hover:text-white"
                >
                  <Filter className="h-4 w-4" />
                </button>
              </div>

              {/* Table matching Reference Image 1 */}
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#262232] text-[#7A7688] font-semibold">
                    <tr>
                      <th className="pb-3 font-semibold">Lead Name</th>
                      <th className="pb-3 font-semibold">Company</th>
                      <th className="pb-3 font-semibold">Deal Size</th>
                      <th className="pb-3 font-semibold">Stage</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#262232]/60">
                    {/* Reference Row 1 */}
                    <tr className="hover:bg-white/[0.02] transition">
                      <td className="py-3.5 flex items-center gap-2.5">
                        <div className="h-7 w-7 rounded-full bg-amber-500/20 text-amber-300 font-bold flex items-center justify-center text-[10px]">
                          ES
                        </div>
                        <span className="font-bold text-white">Eddard Stark</span>
                      </td>
                      <td className="py-3.5 text-[#A19DAE]">House Stark</td>
                      <td className="py-3.5 font-bold text-white font-mono">$13,000</td>
                      <td className="py-3.5">
                        <div className="flex items-center gap-1.5">
                          <span className="rounded-full bg-rose-950/40 border border-rose-800/40 px-2.5 py-0.5 text-[10px] font-semibold text-rose-300">
                            High value
                          </span>
                          <span className="rounded-full bg-emerald-950/50 border border-emerald-700/50 px-2.5 py-0.5 text-[10px] font-semibold text-[#9EF01A]">
                            Closed won
                          </span>
                        </div>
                      </td>
                    </tr>

                    {/* Reference Row 2 */}
                    <tr className="hover:bg-white/[0.02] transition">
                      <td className="py-3.5 flex items-center gap-2.5">
                        <div className="h-7 w-7 rounded-full bg-purple-500/20 text-purple-300 font-bold flex items-center justify-center text-[10px]">
                          ST
                        </div>
                        <span className="font-bold text-white">Sara Tim</span>
                      </td>
                      <td className="py-3.5 text-[#A19DAE]">House Stark</td>
                      <td className="py-3.5 font-bold text-white font-mono">$13,000</td>
                      <td className="py-3.5">
                        <div className="flex items-center gap-1.5">
                          <span className="rounded-full bg-rose-950/40 border border-rose-800/40 px-2.5 py-0.5 text-[10px] font-semibold text-rose-300">
                            High value
                          </span>
                          <span className="rounded-full bg-emerald-950/50 border border-emerald-700/50 px-2.5 py-0.5 text-[10px] font-semibold text-[#9EF01A]">
                            Closed won
                          </span>
                        </div>
                      </td>
                    </tr>

                    {/* Dynamic Project Initiatives */}
                    {projects.slice(0, 3).map((p) => (
                      <tr key={p.id} className="hover:bg-white/[0.02] transition">
                        <td className="py-3.5 flex items-center gap-2.5">
                          <div className="h-7 w-7 rounded-full bg-[#9EF01A]/20 text-[#9EF01A] font-bold flex items-center justify-center text-[10px]">
                            PR
                          </div>
                          <div>
                            <span className="font-bold text-white">{p.title}</span>
                            <span className="block text-[10px] text-[#7A7688]">PRJ-{p.id}</span>
                          </div>
                        </td>
                        <td className="py-3.5 text-[#A19DAE]">{p.category || 'Core Operations'}</td>
                        <td className="py-3.5 font-bold text-white font-mono">
                          {p.work_assignments_count ? `${p.work_assignments_count * 12} pts` : 'Active'}
                        </td>
                        <td className="py-3.5">
                          <span className="rounded-full bg-[#1F1C2B] border border-[#262232] px-2.5 py-0.5 text-[10px] font-semibold text-[#9EF01A]">
                            {p.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-[#262232] flex items-center justify-between">
              <span className="text-xs text-[#8E8A9C]">
                Tracking {projects.length} operational projects & initiatives
              </span>
              <Link
                to="/manager/projects"
                className="text-xs font-semibold text-[#9EF01A] hover:underline flex items-center gap-1"
              >
                <span>Open Project Registry</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
