import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Edit2,
  FileText,
  FolderKanban,
  Layers,
  Paperclip,
  Plus,
  Send,
  Shield,
  Trash2,
  UploadCloud,
  Users,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { departmentsApi, projectsApi, teamsApi, usersApi } from '../../api/services';
import { getErrorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import type {
  DepartmentOut,
  ProjectCreate,
  ProjectOut,
  ProjectOverviewOut,
  ProjectStatus,
  ProjectUpdate,
  TeamOut,
  UserOut,
} from '../../types/api';
import { formatDate, formatStatusLabel } from '../../utils/format';
import { AppLayout } from '../../components/layout/AppLayout';
import { AlertBanner, Card, EmptyState, Skeleton } from '../../components/ui/Primitives';
import { ConfirmDialog, Modal } from '../../components/ui/Modal';
import { StatusBadge } from '../../components/ui/StatusBadge';

const PROJECT_STATUSES: ProjectStatus[] = ['draft', 'active', 'on_hold', 'completed', 'cancelled'];
const PRIORITIES = [
  { value: 'low', label: 'Low', color: 'border-slate-300 text-slate-700 bg-slate-50' },
  { value: 'medium', label: 'Medium', color: 'border-amber-300 text-amber-700 bg-amber-50' },
  { value: 'high', label: 'High', color: 'border-orange-300 text-orange-700 bg-orange-50' },
  { value: 'urgent', label: 'Urgent', color: 'border-red-400 text-red-700 bg-red-50' },
];

const CATEGORIES = [
  'Core Infrastructure',
  'Software Engineering',
  'Security & Compliance',
  'Operations & DevOps',
  'Client Delivery',
  'Research & Architecture',
  'Product Innovation',
];

const CONFIDENTIALITY_LEVELS = ['Internal', 'Confidential', 'Restricted', 'Public'];

interface FileAttachment {
  name: string;
  size: string;
  type: string;
}

export function ProjectsPage() {
  const { user } = useAuth();
  const isManager = user?.role === 'manager';

  const [projects, setProjects] = useState<ProjectOut[]>([]);
  const [departments, setDepartments] = useState<DepartmentOut[]>([]);
  const [teams, setTeams] = useState<TeamOut[]>([]);
  const [leaders, setLeaders] = useState<UserOut[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // Unified Form Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [formStep, setFormStep] = useState<1 | 2 | 3 | 4>(1);
  const [editing, setEditing] = useState<ProjectOut | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Form Fields
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [objectives, setObjectives] = useState('');
  const [scope, setScope] = useState('');
  const [requirements, setRequirements] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [priority, setPriority] = useState('medium');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [selectedDeptIds, setSelectedDeptIds] = useState<number[]>([]);
  const [selectedTeamIds, setSelectedTeamIds] = useState<number[]>([]);
  const [selectedLeaderIds, setSelectedLeaderIds] = useState<number[]>([]);
  const [instructions, setInstructions] = useState('');
  const [deliverables, setDeliverables] = useState('');
  const [successCriteria, setSuccessCriteria] = useState('');
  const [confidentiality, setConfidentiality] = useState('Internal');
  const [teamDeadlines, setTeamDeadlines] = useState<Record<string, string>>({});
  const [attachments, setAttachments] = useState<FileAttachment[]>([]);
  const [editingStatus, setEditingStatus] = useState<ProjectStatus>('draft');

  // Overview / Metrics Modal State
  const [overviewModalOpen, setOverviewModalOpen] = useState(false);
  const [overviewTarget, setOverviewTarget] = useState<ProjectOut | null>(null);
  const [overviewData, setOverviewData] = useState<ProjectOverviewOut | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(false);

  // Delete State
  const [deleteTarget, setDeleteTarget] = useState<ProjectOut | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [proj, depts, tms, allUsers] = await Promise.all([
        projectsApi.list(),
        departmentsApi.list(),
        teamsApi.list(),
        usersApi.list(),
      ]);
      setProjects(proj);
      setDepartments(depts);
      setTeams(tms);
      setLeaders(allUsers.filter((u) => u.role === 'team_leader' && u.is_active));
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load projects and organization data'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [isManager]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((p) => {
      const matchesStatus = statusFilter === 'all' || p.status === statusFilter;
      const matchesQuery =
        !q ||
        p.title.toLowerCase().includes(q) ||
        (p.description ?? '').toLowerCase().includes(q) ||
        (p.category ?? '').toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [projects, search, statusFilter]);

  // Open Unified Creation Modal
  const openCreate = () => {
    setEditing(null);
    setFormStep(1);
    setTitle('');
    setDescription('');
    setObjectives('');
    setScope('');
    setRequirements('');
    setCategory(CATEGORIES[0]);
    setPriority('medium');
    setStartDate(new Date().toISOString().split('T')[0]);
    const defaultEnd = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    setEndDate(defaultEnd);
    setSelectedDeptIds([]);
    setSelectedTeamIds([]);
    setSelectedLeaderIds([]);
    setInstructions('');
    setDeliverables('');
    setSuccessCriteria('');
    setConfidentiality('Internal');
    setTeamDeadlines({});
    setAttachments([
      { name: 'Architecture_Spec_v1.pdf', size: '2.4 MB', type: 'application/pdf' },
      { name: 'Deliverables_Checklist.docx', size: '480 KB', type: 'application/vnd.word' },
    ]);
    setEditingStatus('draft');
    setModalOpen(true);
  };

  // Open Edit Project Modal
  const openEdit = (p: ProjectOut) => {
    setEditing(p);
    setFormStep(1);
    setTitle(p.title);
    setDescription(p.description ?? '');
    setObjectives(p.objectives ?? '');
    setScope(p.scope ?? '');
    setRequirements(p.requirements ?? '');
    setCategory(p.category ?? CATEGORIES[0]);
    setPriority(p.priority ?? 'medium');
    setStartDate(p.start_date ?? '');
    setEndDate(p.end_date ?? '');
    setInstructions(p.instructions ?? '');
    setDeliverables(p.deliverables ?? '');
    setSuccessCriteria(p.success_criteria ?? '');
    setConfidentiality(p.confidentiality ?? 'Internal');
    setEditingStatus(p.status);
    setSelectedDeptIds([]);
    setSelectedTeamIds([]);
    setSelectedLeaderIds([]);
    setAttachments([]);
    setModalOpen(true);
  };

  // Open Project Overview / Metrics Modal
  const openOverview = async (p: ProjectOut) => {
    setOverviewTarget(p);
    setOverviewModalOpen(true);
    setOverviewLoading(true);
    try {
      const data = await projectsApi.getOverview(p.id);
      setOverviewData(data);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to fetch project overview metrics'));
    } finally {
      setOverviewLoading(false);
    }
  };

  // Helper functions for selection
  const toggleDept = (deptId: number) => {
    setSelectedDeptIds((prev) =>
      prev.includes(deptId) ? prev.filter((id) => id !== deptId) : [...prev, deptId]
    );
  };

  const toggleTeam = (teamId: number) => {
    setSelectedTeamIds((prev) => {
      const next = prev.includes(teamId) ? prev.filter((id) => id !== teamId) : [...prev, teamId];
      // If adding team, auto-select its team leader if present
      if (!prev.includes(teamId)) {
        const teamObj = teams.find((t) => t.id === teamId);
        if (teamObj?.leader_id && !selectedLeaderIds.includes(teamObj.leader_id)) {
          setSelectedLeaderIds((lPrev) => [...lPrev, teamObj.leader_id!]);
        }
      }
      return next;
    });
  };

  const toggleLeader = (leaderId: number) => {
    setSelectedLeaderIds((prev) =>
      prev.includes(leaderId) ? prev.filter((id) => id !== leaderId) : [...prev, leaderId]
    );
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const newFiles: FileAttachment[] = Array.from(e.target.files).map((f) => ({
        name: f.name,
        size: `${(f.size / 1024).toFixed(0)} KB`,
        type: f.type || 'document',
      }));
      setAttachments((prev) => [...prev, ...newFiles]);
    }
  };

  const removeAttachment = (index: number) => {
    setAttachments((prev) => prev.filter((_, i) => i !== index));
  };

  // Submit Handler (Draft or Publish)
  const handleSubmitUnified = async (shouldPublish: boolean) => {
    if (!title.trim()) {
      setError('Project title is required');
      setFormStep(1);
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      if (editing) {
        const payload: ProjectUpdate = {
          title: title.trim(),
          description: description.trim() || undefined,
          objectives: objectives.trim() || undefined,
          scope: scope.trim() || undefined,
          requirements: requirements.trim() || undefined,
          category,
          priority,
          status: shouldPublish ? 'active' : editingStatus,
          start_date: startDate || null,
          end_date: endDate || null,
          instructions: instructions.trim() || undefined,
          deliverables: deliverables.trim() || undefined,
          department_ids: selectedDeptIds.length > 0 ? selectedDeptIds : undefined,
          team_ids: selectedTeamIds.length > 0 ? selectedTeamIds : undefined,
          leader_ids: selectedLeaderIds.length > 0 ? selectedLeaderIds : undefined,
          publish: shouldPublish,
        };
        const updated = await projectsApi.update(editing.id, payload);
        setProjects((prev) => prev.map((p) => (p.id === editing.id ? updated : p)));
        setSuccessMsg(
          shouldPublish
            ? `Project "${updated.title}" published! Automatic work assignments dispatched to team leaders.`
            : `Project "${updated.title}" changes saved successfully.`
        );
      } else {
        const payload: ProjectCreate = {
          title: title.trim(),
          description: description.trim() || undefined,
          objectives: objectives.trim() || undefined,
          scope: scope.trim() || undefined,
          requirements: requirements.trim() || undefined,
          category,
          priority,
          start_date: startDate || null,
          end_date: endDate || null,
          department_ids: selectedDeptIds,
          team_ids: selectedTeamIds,
          leader_ids: selectedLeaderIds,
          instructions: instructions.trim() || undefined,
          deliverables: deliverables.trim() || undefined,
          success_criteria: successCriteria.trim() || undefined,
          confidentiality,
          team_deadlines: teamDeadlines,
          publish: shouldPublish,
        };
        const created = await projectsApi.create(payload);
        setProjects((prev) => [created, ...prev]);
        setSuccessMsg(
          shouldPublish
            ? `Project "${created.title}" published! Automatically generated ${selectedLeaderIds.length} work assignment(s) for Team Leaders.`
            : `Project "${created.title}" saved as draft.`
        );
      }
      setModalOpen(false);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to save project'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await projectsApi.delete(deleteTarget.id);
      setProjects((prev) => prev.filter((p) => p.id !== deleteTarget.id));
      setDeleteTarget(null);
      setSuccessMsg(`Project "${deleteTarget.title}" deleted.`);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to delete project'));
    } finally {
      setDeleting(false);
    }
  };

  // Filtered lists for Section B
  const availableTeams = useMemo(() => {
    if (selectedDeptIds.length === 0) return teams;
    return teams.filter((t) => selectedDeptIds.includes(t.department_id));
  }, [teams, selectedDeptIds]);

  const availableLeaders = useMemo(() => {
    if (selectedDeptIds.length === 0 && selectedTeamIds.length === 0) return leaders;
    return leaders.filter((l) => {
      const matchDept = l.department_id ? selectedDeptIds.includes(l.department_id) : true;
      const teamMatch = teams.some(
        (t) => selectedTeamIds.includes(t.id) && t.leader_id === l.id
      );
      return matchDept || teamMatch;
    });
  }, [leaders, selectedDeptIds, selectedTeamIds, teams]);

  return (
    <AppLayout
      title="Projects & Work Assignments"
      subtitle="Unify project planning, organizational resource allocation, and automated team leader execution in one workflow."
      breadcrumbs={[{ label: 'Projects' }]}
      searchQuery={search}
      onSearchChange={setSearch}
      actions={
        isManager && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-xl bg-[#172554] px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#1e3a8a]"
          >
            <Plus className="h-4 w-4" />
            New Project
          </button>
        )
      }
    >
      <div className="space-y-5">
        {error && <AlertBanner type="error" message={error} onClose={() => setError(null)} />}
        {successMsg && (
          <AlertBanner type="info" message={successMsg} onClose={() => setSuccessMsg(null)} />
        )}

        {/* Filter Chips */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {['all', ...PROJECT_STATUSES].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                  statusFilter === st
                    ? 'bg-[#172554] text-white shadow-sm'
                    : 'border border-[#E5E7EB] bg-white text-[#6B7280] hover:text-[#111827]'
                }`}
              >
                {st === 'all' ? 'All Projects' : formatStatusLabel(st)}
              </button>
            ))}
          </div>

          <span className="text-xs font-medium text-[#6B7280]">
            Showing {filtered.length} of {projects.length} initiatives
          </span>
        </div>

        {/* Project Cards Grid */}
        {loading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <Card key={i}>
                <Skeleton className="h-5 w-40" />
                <Skeleton className="mt-3 h-12 w-full" />
                <Skeleton className="mt-4 h-4 w-28" />
              </Card>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<FolderKanban className="h-8 w-8 text-[#2563EB]" />}
            title="No projects found"
            description={
              isManager
                ? 'Create a unified project to configure scope, allocate team leaders, and auto-dispatch work assignments.'
                : 'No projects match your current filter.'
            }
            action={
              isManager && (
                <button
                  type="button"
                  onClick={openCreate}
                  className="rounded-xl bg-[#172554] px-4 py-2.5 text-xs font-semibold text-white shadow hover:bg-[#1e3a8a]"
                >
                  Create Unified Project
                </button>
              )
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filtered.map((p) => {
              const priorityObj = PRIORITIES.find((pr) => pr.value === p.priority);
              return (
                <Card
                  key={p.id}
                  className="flex flex-col justify-between border border-[#E5E7EB] transition hover:border-slate-300 hover:shadow-md"
                >
                  <div>
                    {/* Top Meta */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[11px] font-semibold text-[#6B7280]">
                          PRJ-{p.id}
                        </span>
                        {p.category && (
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                            {p.category}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        {p.priority && (
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                              priorityObj?.color ?? 'border-slate-200 text-slate-600 bg-slate-50'
                            }`}
                          >
                            {p.priority}
                          </span>
                        )}
                        <StatusBadge status={p.status} />
                      </div>
                    </div>

                    {/* Title & Description */}
                    <h3 className="mt-3 text-base font-bold text-[#111827]">{p.title}</h3>
                    <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#6B7280]">
                      {p.description || p.objectives || 'No detailed scope description provided.'}
                    </p>

                    {/* Badges / Stats */}
                    <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-[#4B5563]">
                      {p.confidentiality && (
                        <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-700">
                          <Shield className="h-3 w-3 text-slate-500" />
                          {p.confidentiality}
                        </span>
                      )}
                      {p.work_assignments_count !== undefined && (
                        <span className="inline-flex items-center gap-1 rounded bg-blue-50 px-2 py-0.5 text-[10px] font-medium text-[#2563EB]">
                          <Users className="h-3 w-3" />
                          {p.work_assignments_count} assigned leader(s)
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Card Footer */}
                  <div className="mt-5 border-t border-[#E5E7EB] pt-3.5">
                    <div className="flex items-center justify-between text-xs text-[#6B7280]">
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        <Calendar className="h-3.5 w-3.5 text-[#9CA3AF]" />
                        {formatDate(p.start_date)} → {formatDate(p.end_date)}
                      </span>
                    </div>

                    <div className="mt-3.5 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => openOverview(p)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-semibold text-[#2563EB] transition hover:bg-blue-100"
                      >
                        <BarChart3 className="h-3.5 w-3.5" />
                        Overview & Metrics
                      </button>

                      {isManager && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEdit(p)}
                            title="Edit project details and instructions"
                            className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs font-medium text-[#111827] hover:bg-slate-50"
                          >
                            <Edit2 className="h-3.5 w-3.5 text-slate-600" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(p)}
                            title="Delete project"
                            className="inline-flex items-center rounded-lg border border-red-200 bg-white p-1.5 text-xs font-medium text-[#DC2626] hover:bg-red-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* ======================================================== */}
      {/* 4-SECTION UNIFIED PROJECT CREATION / EDITING MODAL       */}
      {/* ======================================================== */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Project — PRJ-${editing.id}` : 'Create Unified Project & Assign Work'}
        subtitle={
          editing
            ? 'Update project scope, modify instructions, or reassign resources.'
            : 'Combine project definition and work assignments into a single automated step.'
        }
        maxWidth="max-w-4xl"
      >
        <div className="space-y-6">
          {/* Step Indicator Tabs */}
          <div className="grid grid-cols-4 gap-2 rounded-xl bg-slate-100 p-1 text-center">
            {[
              { id: 1, label: 'A. Project Info', desc: 'Scope & Timeline' },
              { id: 2, label: 'B. Org Assignment', desc: 'Teams & Leaders' },
              { id: 3, label: 'C. Instructions', desc: 'Deliverables & SLOs' },
              { id: 4, label: 'D. Review & Publish', desc: 'Automated Dispatch' },
            ].map((s) => {
              const active = formStep === s.id;
              const completed = formStep > s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setFormStep(s.id as 1 | 2 | 3 | 4)}
                  className={`flex flex-col items-center justify-center rounded-lg py-2 transition ${
                    active
                      ? 'bg-white font-semibold text-[#172554] shadow-sm'
                      : completed
                      ? 'text-[#2563EB] hover:bg-white/50'
                      : 'text-[#6B7280] hover:bg-white/50'
                  }`}
                >
                  <span className="flex items-center gap-1.5 text-xs font-bold">
                    {completed ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#16A34A]" />
                    ) : (
                      <span>{s.id}.</span>
                    )}
                    {s.label}
                  </span>
                  <span className="hidden text-[10px] text-slate-500 sm:inline">{s.desc}</span>
                </button>
              );
            })}
          </div>

          {/* SECTION A: PROJECT INFORMATION */}
          {formStep === 1 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#374151]">
                    Project Title *
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g., Enterprise Payment Gateway Migration v2"
                    className="mt-1 h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] px-3.5 text-sm font-medium focus:border-[#2563EB] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#374151]">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="mt-1 h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] px-3 text-sm focus:border-[#2563EB] focus:bg-white focus:outline-none"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#374151]">
                    Priority
                  </label>
                  <div className="mt-1 grid grid-cols-4 gap-2">
                    {PRIORITIES.map((pr) => (
                      <button
                        key={pr.value}
                        type="button"
                        onClick={() => setPriority(pr.value)}
                        className={`rounded-xl border py-2 text-xs font-semibold uppercase tracking-wider transition ${
                          priority === pr.value
                            ? 'border-[#172554] bg-[#172554] text-white shadow-sm'
                            : 'border-[#E5E7EB] bg-white text-[#6B7280] hover:text-[#111827]'
                        }`}
                      >
                        {pr.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#374151]">
                    Start Date
                  </label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="mt-1 h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] px-3 text-sm focus:border-[#2563EB] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#374151]">
                    Overall Deadline *
                  </label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="mt-1 h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] px-3 text-sm focus:border-[#2563EB] focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#374151]">
                    Project Description
                  </label>
                  <textarea
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="High level overview of the operational initiative..."
                    className="mt-1 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-3 text-sm focus:border-[#2563EB] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#374151]">
                    Objectives
                  </label>
                  <textarea
                    rows={2}
                    value={objectives}
                    onChange={(e) => setObjectives(e.target.value)}
                    placeholder="Key operational benchmarks and milestones..."
                    className="mt-1 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-3 text-sm focus:border-[#2563EB] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#374151]">
                    Scope & Boundaries
                  </label>
                  <textarea
                    rows={2}
                    value={scope}
                    onChange={(e) => setScope(e.target.value)}
                    placeholder="Included systems vs. out-of-scope services..."
                    className="mt-1 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-3 text-sm focus:border-[#2563EB] focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#374151]">
                    Requirements & Constraints
                  </label>
                  <textarea
                    rows={2}
                    value={requirements}
                    onChange={(e) => setRequirements(e.target.value)}
                    placeholder="Compliance constraints, latency budgets, dependency rules..."
                    className="mt-1 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-3 text-sm focus:border-[#2563EB] focus:bg-white focus:outline-none"
                  />
                </div>

                {/* Attachments Section */}
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#374151]">
                    Attach Documents & Files
                  </label>
                  <div className="mt-1.5 flex flex-wrap items-center gap-3">
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-[#2563EB] bg-blue-50/50 px-4 py-2.5 text-xs font-semibold text-[#2563EB] transition hover:bg-blue-50">
                      <UploadCloud className="h-4 w-4" />
                      <span>Upload Files</span>
                      <input
                        type="file"
                        multiple
                        onChange={handleFileUpload}
                        className="hidden"
                      />
                    </label>
                    <span className="text-xs text-[#6B7280]">
                      PDF, DOCX, XLSX, specifications or architectural blueprints.
                    </span>
                  </div>

                  {attachments.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {attachments.map((att, idx) => (
                        <div
                          key={idx}
                          className="flex items-center gap-2 rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-medium text-[#111827] shadow-sm"
                        >
                          <Paperclip className="h-3.5 w-3.5 text-[#2563EB]" />
                          <span>{att.name}</span>
                          <span className="text-[10px] text-[#6B7280]">({att.size})</span>
                          <button
                            type="button"
                            onClick={() => removeAttachment(idx)}
                            className="rounded p-0.5 text-[#9CA3AF] hover:text-[#DC2626]"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* SECTION B: ORGANIZATIONAL ASSIGNMENT */}
          {formStep === 2 && (
            <div className="space-y-5">
              <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-3.5 text-xs text-blue-900">
                <p className="font-semibold">Automated Organizational Allocation</p>
                <p className="mt-0.5 text-blue-700">
                  Select the departments, teams, and Team Leaders involved in this initiative.
                  When published, separate trackable work assignment records are automatically
                  generated for each assigned Team Leader.
                </p>
              </div>

              {/* Departments Multi-Select */}
              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#374151]">
                    1. Target Departments ({selectedDeptIds.length} selected)
                  </label>
                  {selectedDeptIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedDeptIds([])}
                      className="text-xs text-[#2563EB] hover:underline"
                    >
                      Clear
                    </button>
                  )}
                </div>
                {departments.length === 0 ? (
                  <p className="mt-1 text-xs text-[#6B7280]">No departments found.</p>
                ) : (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {departments.map((d) => {
                      const active = selectedDeptIds.includes(d.id);
                      return (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => toggleDept(d.id)}
                          className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium transition ${
                            active
                              ? 'border-[#172554] bg-[#172554] text-white shadow-sm'
                              : 'border-[#E5E7EB] bg-white text-[#4B5563] hover:border-slate-300 hover:text-[#111827]'
                          }`}
                        >
                          <Building2 className="h-3.5 w-3.5 opacity-80" />
                          <span>{d.name}</span>
                          {active && <Check className="h-3.5 w-3.5" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Teams Multi-Select */}
              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#374151]">
                    2. Target Teams ({selectedTeamIds.length} selected)
                  </label>
                  {selectedTeamIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedTeamIds([])}
                      className="text-xs text-[#2563EB] hover:underline"
                    >
                      Clear
                    </button>
                  )}
                </div>
                {availableTeams.length === 0 ? (
                  <p className="mt-1 text-xs text-[#6B7280]">
                    No teams available for the chosen department filter.
                  </p>
                ) : (
                  <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3">
                    {availableTeams.map((t) => {
                      const active = selectedTeamIds.includes(t.id);
                      const dept = departments.find((d) => d.id === t.department_id);
                      const leader = leaders.find((l) => l.id === t.leader_id);
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => toggleTeam(t.id)}
                          className={`flex flex-col items-start rounded-xl border p-2.5 text-left transition ${
                            active
                              ? 'border-[#2563EB] bg-blue-50/50 shadow-sm'
                              : 'border-[#E5E7EB] bg-white hover:border-slate-300'
                          }`}
                        >
                          <div className="flex w-full items-center justify-between">
                            <span className="font-semibold text-xs text-[#111827]">{t.name}</span>
                            {active ? (
                              <CheckCircle2 className="h-4 w-4 text-[#2563EB]" />
                            ) : (
                              <span className="h-4 w-4 rounded-full border border-slate-300" />
                            )}
                          </div>
                          <div className="mt-1 flex flex-wrap gap-1 text-[10px] text-[#6B7280]">
                            {dept && <span>{dept.name}</span>}
                            {leader && <span>• TL: {leader.full_name}</span>}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Team Leaders Multi-Select */}
              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#374151]">
                    3. Assigned Team Leaders ({selectedLeaderIds.length} selected) *
                  </label>
                  {selectedLeaderIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedLeaderIds([])}
                      className="text-xs text-[#2563EB] hover:underline"
                    >
                      Clear
                    </button>
                  )}
                </div>
                {availableLeaders.length === 0 ? (
                  <p className="mt-1 text-xs text-[#6B7280]">
                    No active Team Leaders found matching the selected departments or teams.
                  </p>
                ) : (
                  <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {availableLeaders.map((l) => {
                      const active = selectedLeaderIds.includes(l.id);
                      const dept = departments.find((d) => d.id === l.department_id);
                      return (
                        <button
                          key={l.id}
                          type="button"
                          onClick={() => toggleLeader(l.id)}
                          className={`flex items-center justify-between rounded-xl border p-3 text-left transition ${
                            active
                              ? 'border-[#172554] bg-[#172554] text-white shadow-sm'
                              : 'border-[#E5E7EB] bg-white text-[#111827] hover:border-slate-300'
                          }`}
                        >
                          <div>
                            <p className="text-xs font-bold">{l.full_name}</p>
                            <p
                              className={`text-[11px] ${
                                active ? 'text-slate-200' : 'text-[#6B7280]'
                              }`}
                            >
                              {l.email} {dept ? `• ${dept.name}` : ''}
                            </p>
                          </div>
                          {active ? (
                            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                          ) : (
                            <span className="h-4 w-4 rounded-full border border-slate-300" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* SECTION C: WORK INSTRUCTIONS */}
          {formStep === 3 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#374151]">
                    Confidentiality Level
                  </label>
                  <select
                    value={confidentiality}
                    onChange={(e) => setConfidentiality(e.target.value)}
                    className="mt-1 h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] px-3 text-sm focus:border-[#2563EB] focus:bg-white focus:outline-none"
                  >
                    {CONFIDENTIALITY_LEVELS.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {lvl}
                      </option>
                    ))}
                  </select>
                </div>

                {editing && (
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-[#374151]">
                      Project Status
                    </label>
                    <select
                      value={editingStatus}
                      onChange={(e) => setEditingStatus(e.target.value as ProjectStatus)}
                      className="mt-1 h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] px-3 text-sm focus:border-[#2563EB] focus:bg-white focus:outline-none"
                    >
                      {PROJECT_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {formatStatusLabel(s)}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#374151]">
                    Detailed Instructions for Team Leaders
                  </label>
                  <textarea
                    rows={4}
                    value={instructions}
                    onChange={(e) => setInstructions(e.target.value)}
                    placeholder="Provide actionable guidance, technical constraints, staging URLs, branch naming conventions, architecture requirements..."
                    className="mt-1 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-3 text-sm font-mono text-xs focus:border-[#2563EB] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#374151]">
                    Expected Deliverables
                  </label>
                  <textarea
                    rows={3}
                    value={deliverables}
                    onChange={(e) => setDeliverables(e.target.value)}
                    placeholder="e.g. CI/CD pipeline, Swagger documentation, 90% test coverage, QA signoff..."
                    className="mt-1 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-3 text-sm focus:border-[#2563EB] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#374151]">
                    Success Criteria & Quality Gates
                  </label>
                  <textarea
                    rows={3}
                    value={successCriteria}
                    onChange={(e) => setSuccessCriteria(e.target.value)}
                    placeholder="Zero critical vulnerabilities, latency < 120ms, peer review approvals..."
                    className="mt-1 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-3 text-sm focus:border-[#2563EB] focus:bg-white focus:outline-none"
                  />
                </div>

                {/* Individual Team Deadlines if multiple leaders selected */}
                {selectedLeaderIds.length > 0 && (
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold uppercase tracking-wider text-[#374151]">
                      Individual Team Leader Deadlines (Optional)
                    </label>
                    <p className="text-[11px] text-[#6B7280]">
                      Override the overall project deadline ({endDate || 'not set'}) for specific
                      assigned leaders if phased delivery is required.
                    </p>
                    <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {selectedLeaderIds.map((lid) => {
                        const lObj = leaders.find((l) => l.id === lid);
                        return (
                          <div
                            key={lid}
                            className="flex items-center justify-between rounded-xl border border-[#E5E7EB] bg-white p-2.5"
                          >
                            <span className="text-xs font-semibold text-[#111827]">
                              {lObj?.full_name || `Leader #${lid}`}
                            </span>
                            <input
                              type="date"
                              value={teamDeadlines[String(lid)] || endDate}
                              onChange={(e) =>
                                setTeamDeadlines((prev) => ({
                                  ...prev,
                                  [String(lid)]: e.target.value,
                                }))
                              }
                              className="h-8 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-2 text-xs focus:border-[#2563EB] focus:outline-none"
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* SECTION D: REVIEW AND PUBLISH */}
          {formStep === 4 && (
            <div className="space-y-4">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-emerald-900">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  <span className="font-bold text-sm">Automated Work Assignment Ready</span>
                </div>
                <p className="mt-1 text-xs text-emerald-700">
                  Publishing this project will instantly create the master project record, generate{' '}
                  <span className="font-bold underline">
                    {selectedLeaderIds.length} linked Work Assignment(s)
                  </span>{' '}
                  for assigned Team Leaders, and dispatch notifications directly to their
                  dashboards. No duplicate work assignment creation required!
                </p>
              </div>

              {/* Review Summary Grid */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-[#E5E7EB] bg-white p-3.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
                    Project Overview
                  </span>
                  <p className="mt-1 text-sm font-bold text-[#111827]">{title || '(Untitled)'}</p>
                  <p className="mt-0.5 line-clamp-2 text-xs text-[#6B7280]">
                    {description || 'No description entered.'}
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                      {category}
                    </span>
                    <span className="rounded bg-blue-100 px-2 py-0.5 text-[10px] font-semibold text-blue-800 uppercase">
                      {priority}
                    </span>
                    <span className="rounded bg-purple-100 px-2 py-0.5 text-[10px] font-semibold text-purple-800">
                      {confidentiality}
                    </span>
                  </div>
                </div>

                <div className="rounded-xl border border-[#E5E7EB] bg-white p-3.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
                    Timeline & Milestones
                  </span>
                  <p className="mt-1 text-xs font-semibold text-[#111827]">
                    Start Date: <span className="font-normal">{startDate || 'Immediate'}</span>
                  </p>
                  <p className="mt-0.5 text-xs font-semibold text-[#111827]">
                    Overall Deadline:{' '}
                    <span className="font-normal text-rose-600">{endDate || 'Not set'}</span>
                  </p>
                  <p className="mt-2 text-[11px] text-[#6B7280]">
                    Attachments: {attachments.length} file(s) attached
                  </p>
                </div>

                <div className="rounded-xl border border-[#E5E7EB] bg-white p-3.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
                    Organizational Targets
                  </span>
                  <div className="mt-1.5 space-y-1 text-xs text-[#374151]">
                    <p>
                      <span className="font-semibold">Departments ({selectedDeptIds.length}): </span>
                      {selectedDeptIds.length > 0
                        ? departments
                            .filter((d) => selectedDeptIds.includes(d.id))
                            .map((d) => d.name)
                            .join(', ')
                        : 'All / Organization-wide'}
                    </p>
                    <p>
                      <span className="font-semibold">Teams ({selectedTeamIds.length}): </span>
                      {selectedTeamIds.length > 0
                        ? teams
                            .filter((t) => selectedTeamIds.includes(t.id))
                            .map((t) => t.name)
                            .join(', ')
                        : 'All appropriate teams'}
                    </p>
                  </div>
                </div>

                <div className="rounded-xl border border-[#E5E7EB] bg-white p-3.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
                    Assigned Team Leaders ({selectedLeaderIds.length})
                  </span>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {selectedLeaderIds.length === 0 ? (
                      <p className="text-xs text-amber-600">
                        No team leaders selected. Work assignments will not be dispatched yet.
                      </p>
                    ) : (
                      selectedLeaderIds.map((lid) => {
                        const lObj = leaders.find((l) => l.id === lid);
                        return (
                          <span
                            key={lid}
                            className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2 py-0.5 text-xs font-medium text-[#2563EB]"
                          >
                            <Users className="h-3 w-3" />
                            {lObj?.full_name || `Leader #${lid}`}
                          </span>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Instructions & Deliverables Preview */}
                {(instructions || deliverables) && (
                  <div className="rounded-xl border border-[#E5E7EB] bg-white p-3.5 sm:col-span-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
                      Instructions & Deliverables
                    </span>
                    {instructions && (
                      <p className="mt-1 font-mono text-xs text-[#374151] line-clamp-2">
                        {instructions}
                      </p>
                    )}
                    {deliverables && (
                      <p className="mt-1 text-xs text-[#6B7280] line-clamp-1">
                        <span className="font-semibold text-slate-700">Deliverables: </span>
                        {deliverables}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Stepper Navigation & Action Buttons */}
          <div className="flex items-center justify-between border-t border-[#E5E7EB] pt-4">
            <div>
              {formStep > 1 && (
                <button
                  type="button"
                  onClick={() => setFormStep((prev) => (prev - 1) as 1 | 2 | 3 | 4)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2 text-xs font-semibold text-[#111827] hover:bg-slate-50"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Previous
                </button>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-xl border border-[#E5E7EB] px-4 py-2 text-xs font-medium text-[#6B7280] hover:bg-slate-50"
              >
                Cancel
              </button>

              {/* Save as Draft (Available anytime) */}
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleSubmitUnified(false)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-[#374151] shadow-sm hover:bg-slate-50 disabled:opacity-60"
              >
                Save as Draft
              </button>

              {/* Next step OR Publish button */}
              {formStep < 4 ? (
                <button
                  type="button"
                  onClick={() => setFormStep((prev) => (prev + 1) as 1 | 2 | 3 | 4)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#172554] px-4 py-2 text-xs font-semibold text-white shadow hover:bg-[#1e3a8a]"
                >
                  Next Step
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleSubmitUnified(true)}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-700 to-indigo-800 px-5 py-2 text-xs font-bold text-white shadow-md hover:from-blue-800 hover:to-indigo-900 disabled:opacity-60"
                >
                  <Send className="h-3.5 w-3.5" />
                  {submitting ? 'Publishing...' : 'Publish Project'}
                </button>
              )}
            </div>
          </div>
        </div>
      </Modal>

      {/* ======================================================== */}
      {/* SECTION 5: PROJECT OVERVIEW & METRICS MONITORING MODAL   */}
      {/* ======================================================== */}
      <Modal
        open={overviewModalOpen}
        onClose={() => setOverviewModalOpen(false)}
        title={overviewTarget ? `Project Overview & Metrics — ${overviewTarget.title}` : 'Overview'}
        subtitle="Live telemetry, organizational progress breakdown, and chronological audit activity."
        maxWidth="max-w-4xl"
      >
        {overviewLoading ? (
          <div className="space-y-4 py-6">
            <Skeleton className="h-8 w-48" />
            <div className="grid grid-cols-4 gap-3">
              {[1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-20 w-full" />
              ))}
            </div>
            <Skeleton className="h-48 w-full" />
          </div>
        ) : overviewData ? (
          <div className="space-y-6">
            {/* Header Status & Progress Bar */}
            <div className="rounded-xl border border-[#E5E7EB] bg-slate-50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-[#6B7280]">
                    PRJ-{overviewData.project_id}
                  </span>
                  <StatusBadge status={overviewData.status} />
                  <span className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-xs font-bold text-slate-700 uppercase">
                    Priority: {overviewData.priority}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-2xl font-black text-[#16A34A]">
                    {overviewData.overall_progress}%
                  </span>
                  <span className="ml-1 text-xs font-medium text-[#6B7280]">Completed</span>
                </div>
              </div>

              {/* Visual Progress Bar */}
              <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-blue-600 to-emerald-500 transition-all duration-500"
                  style={{ width: `${overviewData.overall_progress}%` }}
                />
              </div>
            </div>

            {/* Key Metrics KPI Grid */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-6">
              <div className="rounded-xl border border-[#E5E7EB] bg-white p-3 text-center shadow-sm">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">
                  Teams
                </p>
                <p className="mt-1 text-xl font-bold text-[#111827]">{overviewData.total_teams}</p>
              </div>
              <div className="rounded-xl border border-[#E5E7EB] bg-white p-3 text-center shadow-sm">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">
                  Leaders
                </p>
                <p className="mt-1 text-xl font-bold text-[#111827]">
                  {overviewData.total_leaders}
                </p>
              </div>
              <div className="rounded-xl border border-[#E5E7EB] bg-white p-3 text-center shadow-sm">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">
                  Employees
                </p>
                <p className="mt-1 text-xl font-bold text-[#111827]">
                  {overviewData.total_employees}
                </p>
              </div>
              <div className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-3 text-center shadow-sm">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-700">
                  Completed
                </p>
                <p className="mt-1 text-xl font-bold text-emerald-700">
                  {overviewData.completed_tasks}
                </p>
              </div>
              <div className="rounded-xl border border-blue-100 bg-blue-50/50 p-3 text-center shadow-sm">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#2563EB]">
                  In Progress
                </p>
                <p className="mt-1 text-xl font-bold text-[#2563EB]">
                  {overviewData.in_progress_tasks}
                </p>
              </div>
              <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-3 text-center shadow-sm">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-rose-700">
                  Overdue
                </p>
                <p className="mt-1 text-xl font-bold text-rose-700">
                  {overviewData.overdue_tasks}
                </p>
              </div>
            </div>

            {/* Progress Visualization Charts */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {/* Team Progress Breakdown */}
              <div className="rounded-xl border border-[#E5E7EB] bg-white p-4 shadow-sm">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#374151]">
                  Progress by Team / Leader
                </h4>
                {overviewData.progress_by_team.length === 0 ? (
                  <p className="mt-4 text-xs text-[#6B7280]">
                    No tasks or teams assigned yet to measure progress.
                  </p>
                ) : (
                  <div className="mt-3 space-y-3">
                    {overviewData.progress_by_team.map((tp, idx) => (
                      <div key={idx} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-[#111827]">
                            {tp.name}{' '}
                            {tp.leader_name && (
                              <span className="text-[#6B7280]">({tp.leader_name})</span>
                            )}
                          </span>
                          <span className="font-bold text-[#2563EB]">{tp.progress_pct}%</span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-[#2563EB]"
                            style={{ width: `${tp.progress_pct}%` }}
                          />
                        </div>
                        <div className="flex justify-between text-[10px] text-[#6B7280]">
                          <span>
                            {tp.completed_count} / {tp.tasks_count} tasks completed
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Task Status Distribution Chart */}
              <div className="rounded-xl border border-[#E5E7EB] bg-white p-4 shadow-sm">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#374151]">
                  Task Status Distribution
                </h4>
                <div className="mt-2 h-44 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={Object.entries(overviewData.task_status_distribution).map(
                        ([st, cnt]) => ({
                          status: formatStatusLabel(st),
                          count: cnt,
                        })
                      )}
                      margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" vertical={false} />
                      <XAxis
                        dataKey="status"
                        tick={{ fontSize: 10, fill: '#6B7280' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fontSize: 10, fill: '#6B7280' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip />
                      <Bar dataKey="count" fill="#172554" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Project Activity Timeline */}
            <div className="rounded-xl border border-[#E5E7EB] bg-white p-4 shadow-sm">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#374151]">
                Project Activity Timeline
              </h4>
              <p className="text-[11px] text-[#6B7280]">
                Chronological audit events tracked directly from backend logs.
              </p>

              {overviewData.activities.length === 0 ? (
                <p className="mt-3 text-xs text-[#6B7280]">No recorded activity events yet.</p>
              ) : (
                <div className="mt-3 space-y-3">
                  {overviewData.activities.map((act) => (
                    <div
                      key={act.id}
                      className="flex items-start gap-3 rounded-lg border border-slate-100 bg-[#F9FAFB] p-2.5 text-xs"
                    >
                      <div className="rounded-full bg-blue-100 p-1 text-[#2563EB]">
                        <Clock className="h-3.5 w-3.5" />
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-[#111827]">{act.action}</span>
                          <span className="text-[10px] text-[#6B7280]">
                            {new Date(act.timestamp).toLocaleString()}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[#4B5563]">{act.details}</p>
                        <p className="text-[10px] text-slate-400">Actor: {act.actor_name}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Overview Footer Actions */}
            {isManager && overviewTarget && (
              <div className="flex items-center justify-end gap-2 border-t border-[#E5E7EB] pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setOverviewModalOpen(false);
                    openEdit(overviewTarget);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E7EB] px-3.5 py-2 text-xs font-semibold text-[#111827] hover:bg-slate-50"
                >
                  <Edit2 className="h-3.5 w-3.5" />
                  Edit Project Details
                </button>
                {overviewTarget.status === 'draft' && (
                  <button
                    type="button"
                    onClick={async () => {
                      setOverviewLoading(true);
                      try {
                        const updated = await projectsApi.update(overviewTarget.id, {
                          publish: true,
                        });
                        setProjects((prev) =>
                          prev.map((p) => (p.id === overviewTarget.id ? updated : p))
                        );
                        setSuccessMsg(`Project "${updated.title}" published!`);
                        setOverviewModalOpen(false);
                      } catch (err) {
                        setError(getErrorMessage(err, 'Failed to publish project'));
                      } finally {
                        setOverviewLoading(false);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#172554] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1e3a8a]"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Publish Now
                  </button>
                )}
              </div>
            )}
          </div>
        ) : (
          <EmptyState
            icon={<AlertCircle className="h-6 w-6 text-slate-400" />}
            title="Overview data unavailable"
            description="Could not load metrics for this project."
          />
        )}
      </Modal>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Project"
        message={`Are you sure you want to delete "${deleteTarget?.title}"? Linked work assignments, tasks, and deliverables will be permanently removed.`}
        confirmLabel="Delete Project"
        loading={deleting}
      />
    </AppLayout>
  );
}
