import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  GitBranch,
  Lock,
  Play,
  Plus,
  RotateCcw,
  Send,
  XCircle,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { decisionsApi, impactApi, projectsApi } from '../../api/services';
import { getErrorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import type { DecisionOut, ImpactAnalysisResult, ProjectOut } from '../../types/api';
import { formatDate } from '../../utils/format';
import { AppLayout } from '../../components/layout/AppLayout';
import { AlertBanner, Card, EmptyState, Skeleton } from '../../components/ui/Primitives';
import { Modal } from '../../components/ui/Modal';
import { StatusBadge } from '../../components/ui/StatusBadge';

interface DecisionForm {
  title: string;
  description: string;
  project_id: string;
}

export function DecisionsImpactPage() {
  const { user } = useAuth();
  const isManager = user?.role === 'manager';

  const [decisions, setDecisions] = useState<DecisionOut[]>([]);
  const [projects, setProjects] = useState<ProjectOut[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  // Create decision modal
  const [createOpen, setCreateOpen] = useState(false);
  const form = useForm<DecisionForm>();

  // Reverse modal
  const [reverseTarget, setReverseTarget] = useState<DecisionOut | null>(null);
  const [reverseReason, setReverseReason] = useState('');

  // Impact Explorer state
  const [sourceNode, setSourceNode] = useState('');
  const [maxDepth, setMaxDepth] = useState(10);
  const [selectedDecisionId, setSelectedDecisionId] = useState<string>('');
  const [impactResult, setImpactResult] = useState<ImpactAnalysisResult | null>(null);
  const [analyzing, setAnalyzing] = useState(false);

  useEffect(() => {
    Promise.all([decisionsApi.list(), projectsApi.list()])
      .then(([dec, proj]) => {
        setDecisions(dec);
        setProjects(proj);
      })
      .catch((err) => setError(getErrorMessage(err, 'Failed to load decisions')))
      .finally(() => setLoading(false));
  }, []);

  const filteredDecisions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return decisions.filter(
      (d) =>
        !q ||
        d.title.toLowerCase().includes(q) ||
        (d.description ?? '').toLowerCase().includes(q) ||
        d.status.toLowerCase().includes(q)
    );
  }, [decisions, search]);

  const onCreateDecision = async (values: DecisionForm) => {
    setError(null);
    try {
      const created = await decisionsApi.create({
        title: values.title.trim(),
        description: values.description.trim() || undefined,
        project_id: values.project_id ? Number(values.project_id) : null,
      });
      setDecisions((prev) => [created, ...prev]);
      setCreateOpen(false);
      form.reset();
      setSuccess('Draft decision created.');
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to create decision'));
    }
  };

  const handleSubmitForApproval = async (id: number) => {
    setError(null);
    try {
      await decisionsApi.submit(id);
      setDecisions((prev) =>
        prev.map((d) => (d.id === id ? { ...d, status: 'pending_approval' } : d))
      );
      setSuccess('Decision submitted for approval.');
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to submit decision'));
    }
  };

  const handleApprove = async (id: number, approved: boolean) => {
    setError(null);
    try {
      const updated = await decisionsApi.approve(id, { approved });
      setDecisions((prev) => prev.map((d) => (d.id === id ? updated : d)));
      setSuccess(approved ? 'Decision approved.' : 'Decision rejected.');
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to process approval'));
    }
  };

  const handleReverse = async () => {
    if (!reverseTarget || !reverseReason.trim()) return;
    setError(null);
    try {
      const updated = await decisionsApi.reverse(reverseTarget.id, {
        reversal_reason: reverseReason.trim(),
      });
      setDecisions((prev) => prev.map((d) => (d.id === reverseTarget.id ? updated : d)));
      setReverseTarget(null);
      setReverseReason('');
      setSuccess('Decision reversed and logged to audit trail.');
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to reverse decision'));
    }
  };

  const runAdHocImpact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sourceNode.trim()) return;
    setAnalyzing(true);
    setError(null);
    try {
      const res = selectedDecisionId && isManager
        ? await impactApi.analyzeDecision(Number(selectedDecisionId), sourceNode.trim())
        : await impactApi.analyze({ source_node: sourceNode.trim(), max_depth: maxDepth });
      setImpactResult(res);
    } catch (err) {
      setError(getErrorMessage(err, 'Impact analysis failed'));
    } finally {
      setAnalyzing(false);
    }
  };

  const loadStoredImpact = async (decisionId: number) => {
    setAnalyzing(true);
    setError(null);
    try {
      const res = await impactApi.getDecisionResults(decisionId);
      setImpactResult(res);
    } catch (err) {
      setError(getErrorMessage(err, 'No stored impact analysis found for this decision'));
    } finally {
      setAnalyzing(false);
    }
  };

  const directNodes = useMemo(
    () => impactResult?.impacts.filter((i) => i.impact_level === 'direct') ?? [],
    [impactResult]
  );
  const indirectNodes = useMemo(
    () => impactResult?.impacts.filter((i) => i.impact_level === 'indirect') ?? [],
    [impactResult]
  );

  return (
    <AppLayout
      title="Decisions & Ripple Impact"
      subtitle="Govern operational decisions and trace deterministic downstream impact across dependencies."
      breadcrumbs={[{ label: 'Decisions & Impact' }]}
      searchQuery={search}
      onSearchChange={setSearch}
      actions={
        isManager && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#172554] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1e3a8a]"
          >
            <Plus className="h-4 w-4" />
            New Decision
          </button>
        )
      }
    >
      <div className="space-y-6">
        {error && <AlertBanner type="error" message={error} onClose={() => setError(null)} />}
        {success && <AlertBanner type="success" message={success} onClose={() => setSuccess(null)} />}

        {/* INNOVEDAM 2026 PS-02 Rules & Protocol Card */}
        <Card className="border-blue-200 bg-gradient-to-r from-blue-50/70 via-indigo-50/40 to-slate-50 p-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between border-b border-blue-100 pb-3 mb-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded-md bg-[#172554] px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                  INNOVEDAM 2026
                </span>
                <h2 className="text-sm font-bold text-[#111827]">
                  PS-02 Decision Impact Engine Rules & Governance
                </h2>
              </div>
              <p className="mt-1 text-xs text-[#4B5563]">
                Deterministic cascade traversal rules governing 30 employees, 120 work items, 132 dependencies, and 60 decisions.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-semibold text-emerald-800">
                <CheckCircle2 className="h-3 w-3" />
                5/5 Rules Enforced
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5 text-xs">
            <div className="rounded-xl border border-blue-100 bg-white p-2.5 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="font-mono font-bold text-[#2563EB]">Rule R1</span>
                <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">Active</span>
              </div>
              <p className="mt-1 font-semibold text-[#111827]">Action Trigger</p>
              <p className="mt-0.5 text-[11px] text-[#6B7280] leading-tight">
                Only approved decisions trigger actions; draft decisions remain isolated.
              </p>
            </div>

            <div className="rounded-xl border border-blue-100 bg-white p-2.5 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="font-mono font-bold text-[#2563EB]">Rule R2</span>
                <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">Active</span>
              </div>
              <p className="mt-1 font-semibold text-[#111827]">Transitive Chain</p>
              <p className="mt-0.5 text-[11px] text-[#6B7280] leading-tight">
                Follow prerequisite to dependent transitively; root node included in scope.
              </p>
            </div>

            <div className="rounded-xl border border-blue-100 bg-white p-2.5 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="font-mono font-bold text-[#2563EB]">Rule R3</span>
                <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">Active</span>
              </div>
              <p className="mt-1 font-semibold text-[#111827]">Notification Filter</p>
              <p className="mt-0.5 text-[11px] text-[#6B7280] leading-tight">
                Notify distinct owners of open work; traverse closed items without alerting owner.
              </p>
            </div>

            <div className="rounded-xl border border-blue-100 bg-white p-2.5 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="font-mono font-bold text-[#2563EB]">Rule R4</span>
                <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">Active</span>
              </div>
              <p className="mt-1 font-semibold text-[#111827]">Confidentiality</p>
              <p className="mt-0.5 text-[11px] text-[#6B7280] leading-tight">
                Confidential decisions redacted for Internal clearance with safe action context.
              </p>
            </div>

            <div className="rounded-xl border border-blue-100 bg-white p-2.5 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="font-mono font-bold text-[#2563EB]">Rule R5</span>
                <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">Active</span>
              </div>
              <p className="mt-1 font-semibold text-[#111827]">Scope Reversals</p>
              <p className="mt-0.5 text-[11px] text-[#6B7280] leading-tight">
                Reversals withdraw/review actions of referenced decision using same affected scope.
              </p>
            </div>
          </div>
        </Card>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          {/* Left: Decisions Governance List */}
          <div className="space-y-4 xl:col-span-5">
            <Card>
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-semibold text-[#111827]">Decision Register</h2>
                <span className="text-xs text-[#6B7280]">{filteredDecisions.length} items</span>
              </div>

              {loading ? (
                <div className="space-y-3">
                  <Skeleton className="h-20 w-full" />
                  <Skeleton className="h-20 w-full" />
                </div>
              ) : filteredDecisions.length === 0 ? (
                <EmptyState
                  icon={<GitBranch className="h-5 w-5" />}
                  title="No decisions yet"
                  description="Managers can create and approve decisions to analyze downstream impact."
                />
              ) : (
                <div className="space-y-3 max-h-[680px] overflow-y-auto pr-1">
                  {filteredDecisions.map((d) => (
                    <div
                      key={d.id}
                      className="rounded-xl border border-[#E5E7EB] p-3.5 transition hover:border-[#2563EB]/40"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-[11px] font-semibold text-[#6B7280]">DEC-{d.id}</span>
                          <h3 className="text-sm font-bold text-[#111827]">{d.title}</h3>
                        </div>
                        <StatusBadge status={d.status} />
                      </div>

                      {d.description && (
                        <p className="mt-1.5 text-xs text-[#6B7280] leading-relaxed">{d.description}</p>
                      )}
                      {d.reversal_reason && (
                        <p className="mt-1.5 rounded-lg bg-purple-50 px-2.5 py-1.5 text-xs text-purple-800">
                          Reversal reason: {d.reversal_reason}
                        </p>
                      )}

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E7EB] pt-2.5">
                        <span className="text-[11px] text-[#6B7280]">{formatDate(d.created_at)}</span>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => loadStoredImpact(d.id)}
                            className="rounded-lg border border-[#E5E7EB] px-2.5 py-1 text-[11px] font-medium text-[#111827] hover:bg-slate-50"
                          >
                            View Impact
                          </button>

                          {isManager && d.status === 'draft' && (
                            <button
                              type="button"
                              onClick={() => handleSubmitForApproval(d.id)}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#2563EB] px-2.5 py-1 text-[11px] font-semibold text-white"
                            >
                              <Send className="h-3 w-3" />
                              Submit
                            </button>
                          )}

                          {isManager && d.status === 'pending_approval' && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleApprove(d.id, true)}
                                className="inline-flex items-center gap-1 rounded-lg bg-[#16A34A] px-2.5 py-1 text-[11px] font-semibold text-white"
                              >
                                <CheckCircle2 className="h-3 w-3" />
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={() => handleApprove(d.id, false)}
                                className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1 text-[11px] font-semibold text-[#DC2626]"
                              >
                                <XCircle className="h-3 w-3" />
                                Reject
                              </button>
                            </>
                          )}

                          {isManager && d.status === 'approved' && (
                            <button
                              type="button"
                              onClick={() => setReverseTarget(d)}
                              className="inline-flex items-center gap-1 rounded-lg border border-purple-200 bg-purple-50 px-2.5 py-1 text-[11px] font-semibold text-purple-700"
                            >
                              <RotateCcw className="h-3 w-3" />
                              Reverse
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>

          {/* Right: Deterministic Impact Analysis Explorer */}
          <div className="space-y-6 xl:col-span-7">
            <Card>
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-base font-bold text-[#111827]">Ripple Impact Explorer</h2>
                  <p className="text-xs text-[#6B7280]">
                    Deterministic NetworkX BFS traversal over PS-02 dataset & database dependencies.
                  </p>
                </div>
                <span className="rounded-full bg-lime-100 px-2.5 py-1 text-[11px] font-semibold text-[#3F6212]">
                  Cycle-Safe BFS
                </span>
              </div>

              <form onSubmit={runAdHocImpact} className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                <div className="sm:col-span-5">
                  <label className="block text-[11px] font-semibold uppercase text-[#374151]">
                    Source Node *
                  </label>
                  <input
                    type="text"
                    value={sourceNode}
                    onChange={(e) => setSourceNode(e.target.value)}
                    placeholder="e.g. Node-A or Task ID"
                    required
                    className="mt-1 h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] px-3.5 text-sm focus:border-[#2563EB] focus:bg-white focus:outline-none"
                  />
                </div>

                {isManager ? (
                  <div className="sm:col-span-4">
                    <label className="block text-[11px] font-semibold uppercase text-[#374151]">
                      Persist to Decision (optional)
                    </label>
                    <select
                      value={selectedDecisionId}
                      onChange={(e) => setSelectedDecisionId(e.target.value)}
                      className="mt-1 h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] px-3 text-sm"
                    >
                      <option value="">Ad-hoc simulation only</option>
                      {decisions
                        .filter((d) => d.status !== 'draft')
                        .map((d) => (
                          <option key={d.id} value={d.id}>
                            DEC-{d.id}: {d.title}
                          </option>
                        ))}
                    </select>
                  </div>
                ) : (
                  <div className="sm:col-span-4">
                    <label className="block text-[11px] font-semibold uppercase text-[#374151]">
                      Max Traversal Depth
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={maxDepth}
                      onChange={(e) => setMaxDepth(Number(e.target.value))}
                      className="mt-1 h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] px-3 text-sm"
                    />
                  </div>
                )}

                <div className="sm:col-span-3 flex items-end">
                  <button
                    type="submit"
                    disabled={analyzing}
                    className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-[#172554] px-4 text-xs font-semibold text-white transition hover:bg-[#1e3a8a] disabled:opacity-60"
                  >
                    <Play className="h-3.5 w-3.5" />
                    {analyzing ? 'Analyzing...' : 'Run Impact'}
                  </button>
                </div>
              </form>
            </Card>

            {impactResult ? (
              <div className="space-y-5">
                {impactResult.cycles_detected && (
                  <AlertBanner
                    type="info"
                    message={
                      impactResult.message ||
                      'Cycles detected in dependency graph; traversal was safely depth-limited.'
                    }
                  />
                )}
                {!impactResult.cycles_detected && impactResult.message && (
                  <AlertBanner type="info" message={impactResult.message} />
                )}

                <div className="grid grid-cols-3 gap-4">
                  <Card className="p-4">
                    <p className="text-xs font-medium text-[#6B7280]">Total Impacted</p>
                    <p className="mt-1 text-2xl font-bold text-[#111827]">{impactResult.total_impacted}</p>
                  </Card>
                  <Card className="p-4">
                    <p className="text-xs font-medium text-[#6B7280]">Direct (Hop 1)</p>
                    <p className="mt-1 text-2xl font-bold text-[#2563EB]">{impactResult.direct_count}</p>
                  </Card>
                  <Card className="p-4">
                    <p className="text-xs font-medium text-[#6B7280]">Indirect (Hop 2+)</p>
                    <p className="mt-1 text-2xl font-bold text-[#F59E0B]">{impactResult.indirect_count}</p>
                  </Card>
                </div>

                {/* Chart + Cascade Tiers */}
                <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                  <Card>
                    <h3 className="text-sm font-semibold text-[#111827] mb-3">Impact Tier Breakdown</h3>
                    <div className="h-48 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={[
                            { tier: 'Direct', nodes: impactResult.direct_count },
                            { tier: 'Indirect', nodes: impactResult.indirect_count },
                          ]}
                          margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
                          <XAxis dataKey="tier" axisLine={false} tickLine={false} tick={{ fontSize: 12 }} />
                          <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fontSize: 11 }} />
                          <Tooltip />
                          <Bar dataKey="nodes" fill="#172554" radius={[6, 6, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </Card>

                  <Card>
                    <h3 className="text-sm font-semibold text-[#111827] mb-3">Cascade Summary</h3>
                    <div className="space-y-3 text-xs">
                      <div className="rounded-xl bg-[#172554] px-3.5 py-2.5 text-white">
                        <span className="text-[10px] uppercase tracking-wider text-lime-300">Origin Node</span>
                        <p className="font-bold text-sm">{impactResult.source_node}</p>
                      </div>
                      <div className="rounded-xl border border-blue-200 bg-blue-50/60 px-3.5 py-2.5">
                        <span className="font-semibold text-[#2563EB]">
                          Direct Ripple ({directNodes.length})
                        </span>
                        <p className="mt-0.5 text-[#374151]">
                          {directNodes.length > 0
                            ? directNodes.map((n) => n.node).join(', ')
                            : 'None'}
                        </p>
                      </div>
                      <div className="rounded-xl border border-amber-200 bg-amber-50/60 px-3.5 py-2.5">
                        <span className="font-semibold text-amber-700">
                          Indirect Ripple ({indirectNodes.length})
                        </span>
                        <p className="mt-0.5 text-[#374151]">
                          {indirectNodes.length > 0
                            ? indirectNodes.map((n) => n.node).join(', ')
                            : 'None'}
                        </p>
                      </div>
                    </div>
                  </Card>
                </div>

                {/* Detailed Impacted Nodes Table */}
                <Card padding="p-0" className="overflow-hidden">
                  <div className="border-b border-[#E5E7EB] px-5 py-3.5">
                    <h3 className="text-sm font-semibold text-[#111827]">Impacted Nodes & Dependency Paths</h3>
                  </div>
                  {impactResult.impacts.length === 0 ? (
                    <div className="p-6 text-center text-xs text-[#6B7280]">
                      No downstream nodes impacted from "{impactResult.source_node}".
                    </div>
                  ) : (
                    <div className="divide-y divide-[#E5E7EB]">
                      {impactResult.impacts.map((item, idx) => (
                        <div key={`${item.node}-${idx}`} className="flex flex-col gap-2 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-bold text-[#111827]">{item.node}</span>
                              <span
                                className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                  item.impact_level === 'root'
                                    ? 'bg-purple-100 text-purple-800'
                                    : item.impact_level === 'direct'
                                    ? 'bg-blue-50 text-[#2563EB]'
                                    : 'bg-amber-50 text-amber-700'
                                }`}
                              >
                                {item.impact_level === 'root' ? 'Root (Rule R2)' : item.impact_level}
                              </span>
                              {item.status && (
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                    item.status.toLowerCase() === 'closed'
                                      ? 'bg-slate-100 text-slate-700'
                                      : 'bg-emerald-50 text-emerald-700'
                                  }`}
                                >
                                  {item.status}
                                </span>
                              )}
                              {item.is_confidential && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-[#DC2626]">
                                  <Lock className="h-3 w-3" />
                                  Confidential (R4 Redacted)
                                </span>
                              )}
                            </div>

                            {/* Rule R3 & R4 Details */}
                            <div className="flex flex-wrap items-center gap-2 text-[11px]">
                              {item.responsible_employee && (
                                <span
                                  className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-medium ${
                                    item.notify_owner !== false
                                      ? 'bg-emerald-50 text-emerald-800'
                                      : 'bg-amber-50 text-amber-800'
                                  }`}
                                >
                                  {item.notify_owner !== false
                                    ? `✓ Rule R3: Owner ${item.responsible_employee} notified`
                                    : `✗ Rule R3: Owner ${item.responsible_employee} not notified (Closed item traversed)`}
                                </span>
                              )}
                              {item.responsible_leader && (
                                <span className="text-slate-500">
                                  Leader: {item.responsible_leader}
                                </span>
                              )}
                            </div>

                            {item.redacted_context && (
                              <p className="rounded-md bg-slate-50 px-2 py-1 text-[11px] text-slate-600 font-mono">
                                Rule R4 Safe Context: "{item.redacted_context}"
                              </p>
                            )}

                            <div className="mt-1 flex flex-wrap items-center gap-1 text-xs text-[#6B7280]">
                              <span className="text-[11px] font-medium text-slate-400">Path:</span>
                              {item.path.map((hop, hIdx) => (
                                <span key={hIdx} className="inline-flex items-center gap-1">
                                  {hIdx > 0 && <ArrowRight className="h-3 w-3 text-slate-400" />}
                                  <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-[#111827]">
                                    {hop}
                                  </span>
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              </div>
            ) : (
              <EmptyState
                icon={<AlertTriangle className="h-6 w-6" />}
                title="No impact analysis loaded"
                description="Enter a source node above to run BFS dependency analysis, or click 'View Impact' on a decision."
              />
            )}
          </div>
        </div>
      </div>

      {/* Create Decision Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Decision">
        <form onSubmit={form.handleSubmit(onCreateDecision)} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase text-[#374151]">Title *</label>
            <input
              type="text"
              {...form.register('title', { required: true })}
              placeholder="Deprecate Legacy Authentication Endpoint"
              className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] px-3.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase text-[#374151]">Project (optional)</label>
            <select
              {...form.register('project_id')}
              className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] px-3 text-sm"
            >
              <option value="">Organization-wide</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase text-[#374151]">Description</label>
            <textarea
              rows={3}
              {...form.register('description')}
              className="mt-1.5 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-3 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="rounded-xl border border-[#E5E7EB] px-4 py-2 text-sm font-medium"
            >
              Cancel
            </button>
            <button type="submit" className="rounded-xl bg-[#172554] px-5 py-2 text-sm font-semibold text-white">
              Create Draft
            </button>
          </div>
        </form>
      </Modal>

      {/* Reverse Decision Modal */}
      <Modal
        open={Boolean(reverseTarget)}
        onClose={() => setReverseTarget(null)}
        title={`Reverse Decision — ${reverseTarget?.title}`}
      >
        <div className="space-y-4">
          <textarea
            rows={3}
            value={reverseReason}
            onChange={(e) => setReverseReason(e.target.value)}
            placeholder="Mandatory reversal justification for audit log..."
            className="w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-3 text-sm"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setReverseTarget(null)}
              className="rounded-xl border border-[#E5E7EB] px-4 py-2 text-sm font-medium"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleReverse}
              className="rounded-xl bg-purple-700 px-4 py-2 text-sm font-semibold text-white"
            >
              Confirm Reversal
            </button>
          </div>
        </div>
      </Modal>
    </AppLayout>
  );
}
