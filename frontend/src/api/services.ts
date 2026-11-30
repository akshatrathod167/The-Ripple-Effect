import { apiClient } from './client';
import type {
  AuditLogOut,
  DecisionApprove,
  DecisionCreate,
  DecisionOut,
  DecisionReverse,
  DecisionUpdate,
  DepartmentCreate,
  DepartmentOut,
  DepartmentUpdate,
  ImpactAnalysisResult,
  ImpactQuery,
  LoginRequest,
  MeetingCreate,
  MeetingOut,
  MeetingUpdate,
  NotificationOut,
  ParticipantResponse,
  PasswordResetConfirm,
  PasswordResetRequest,
  PasswordResetRequestResponse,
  ProjectCreate,
  ProjectOut,
  ProjectOverviewOut,
  ProjectReport,
  ProjectUpdate,
  RegisterRequest,
  ReportsOverview,
  TaskCreate,
  TaskOut,
  TaskUpdate,
  TeamCreate,
  TeamMemberOut,
  TeamOut,
  TeamReport,
  TeamUpdate,
  TokenResponse,
  UserAdminCreate,
  UserOut,
  UserRole,
  UserUpdate,
  WorkCreate,
  WorkOut,
  WorkStatusUpdate,
  WorkUpdate,
} from '../types/api';

export const authApi = {
  login: (data: LoginRequest) => apiClient.post<TokenResponse>('/api/auth/login', data).then((r) => r.data),
  register: (data: RegisterRequest) =>
    apiClient.post<{ message: string; user_id: number }>('/api/auth/register', data).then((r) => r.data),
  logout: () => apiClient.post<{ message: string }>('/api/auth/logout').then((r) => r.data),
  refresh: (refresh_token: string) =>
    apiClient.post<TokenResponse>('/api/auth/refresh', { refresh_token }).then((r) => r.data),
  requestPasswordReset: (data: PasswordResetRequest) =>
    apiClient.post<PasswordResetRequestResponse>('/api/auth/password-reset/request', data).then((r) => r.data),
  confirmPasswordReset: (data: PasswordResetConfirm) =>
    apiClient.post<{ message: string }>('/api/auth/password-reset/confirm', data).then((r) => r.data),
};

export const usersApi = {
  getMe: () => apiClient.get<UserOut>('/api/users/me').then((r) => r.data),
  updateMe: (data: UserUpdate) => apiClient.patch<UserOut>('/api/users/me', data).then((r) => r.data),
  list: () => apiClient.get<UserOut[]>('/api/users/').then((r) => r.data),
  get: (id: number) => apiClient.get<UserOut>(`/api/users/${id}`).then((r) => r.data),
  updateRole: (id: number, role: UserRole) =>
    apiClient.patch<UserOut>(`/api/users/${id}/role`, { role }).then((r) => r.data),
  setActive: (id: number, is_active: boolean) =>
    apiClient.patch<UserOut>(`/api/users/${id}/activate`, { is_active }).then((r) => r.data),
  create: (data: UserAdminCreate) =>
    apiClient.post<UserOut>('/api/users/', data).then((r) => r.data),
};

export const departmentsApi = {
  list: () => apiClient.get<DepartmentOut[]>('/api/departments/').then((r) => r.data),
  get: (id: number) => apiClient.get<DepartmentOut>(`/api/departments/${id}`).then((r) => r.data),
  create: (data: DepartmentCreate) =>
    apiClient.post<DepartmentOut>('/api/departments/', data).then((r) => r.data),
  update: (id: number, data: DepartmentUpdate) =>
    apiClient.patch<DepartmentOut>(`/api/departments/${id}`, data).then((r) => r.data),
  delete: (id: number) => apiClient.delete(`/api/departments/${id}`),
};

export const teamsApi = {
  list: () => apiClient.get<TeamOut[]>('/api/teams/').then((r) => r.data),
  getMyMembers: () => apiClient.get<TeamMemberOut[]>('/api/teams/my-members').then((r) => r.data),
  get: (id: number) => apiClient.get<TeamOut>(`/api/teams/${id}`).then((r) => r.data),
  create: (data: TeamCreate) => apiClient.post<TeamOut>('/api/teams/', data).then((r) => r.data),
  update: (id: number, data: TeamUpdate) =>
    apiClient.patch<TeamOut>(`/api/teams/${id}`, data).then((r) => r.data),
  addMembers: (teamId: number, user_ids: number[]) =>
    apiClient.post<{ added: number[] }>(`/api/teams/${teamId}/members`, { user_ids }).then((r) => r.data),
  removeMember: (teamId: number, userId: number) =>
    apiClient.delete(`/api/teams/${teamId}/members/${userId}`),
};

export const projectsApi = {
  list: () => apiClient.get<ProjectOut[]>('/api/projects/').then((r) => r.data),
  get: (id: number) => apiClient.get<ProjectOut>(`/api/projects/${id}`).then((r) => r.data),
  getOverview: (id: number) => apiClient.get<ProjectOverviewOut>(`/api/projects/${id}/overview`).then((r) => r.data),
  create: (data: ProjectCreate) => apiClient.post<ProjectOut>('/api/projects/', data).then((r) => r.data),
  update: (id: number, data: ProjectUpdate) =>
    apiClient.patch<ProjectOut>(`/api/projects/${id}`, data).then((r) => r.data),
  delete: (id: number) => apiClient.delete(`/api/projects/${id}`),
};

export const workApi = {
  list: () => apiClient.get<WorkOut[]>('/api/work/').then((r) => r.data),
  get: (id: number) => apiClient.get<WorkOut>(`/api/work/${id}`).then((r) => r.data),
  create: (data: WorkCreate) => apiClient.post<WorkOut>('/api/work/', data).then((r) => r.data),
  publish: (id: number) => apiClient.post<WorkOut>(`/api/work/${id}/publish`).then((r) => r.data),
  update: (id: number, data: WorkUpdate) =>
    apiClient.patch<WorkOut>(`/api/work/${id}`, data).then((r) => r.data),
  updateStatus: (id: number, data: WorkStatusUpdate) =>
    apiClient.patch<WorkOut>(`/api/work/${id}/status`, data).then((r) => r.data),
  uploadDocument: (id: number, file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return apiClient
      .post<{ message: string; document_id: number; filename: string }>(`/api/work/${id}/documents`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((r) => r.data);
  },
  cancel: (id: number) => apiClient.delete(`/api/work/${id}`),
};

export const tasksApi = {
  list: () => apiClient.get<TaskOut[]>('/api/tasks/').then((r) => r.data),
  get: (id: number) => apiClient.get<TaskOut>(`/api/tasks/${id}`).then((r) => r.data),
  create: (data: TaskCreate) => apiClient.post<TaskOut>('/api/tasks/', data).then((r) => r.data),
  update: (id: number, data: TaskUpdate) =>
    apiClient.patch<TaskOut>(`/api/tasks/${id}`, data).then((r) => r.data),
  acknowledge: (id: number) => apiClient.post<{ message: string }>(`/api/tasks/${id}/acknowledge`).then((r) => r.data),
  updateProgress: (id: number, progress_pct: number, note?: string) =>
    apiClient.patch<{ progress_pct: number }>(`/api/tasks/${id}/progress`, { progress_pct, note }).then((r) => r.data),
  reportBlocker: (id: number, blocker_note: string) =>
    apiClient.post<{ message: string }>(`/api/tasks/${id}/blocker`, { blocker_note }).then((r) => r.data),
  submit: (id: number, submission_note?: string) =>
    apiClient.post<{ message: string }>(`/api/tasks/${id}/submit`, { submission_note }).then((r) => r.data),
  review: (id: number, approved: boolean, review_note?: string) =>
    apiClient
      .post<{ message: string; status: string }>(`/api/tasks/${id}/review`, { approved, review_note })
      .then((r) => r.data),
  addAssignee: (id: number, user_id: number, deadline?: string | null) =>
    apiClient
      .post<{ message: string }>(`/api/tasks/${id}/assignees`, { user_id, deadline: deadline || null })
      .then((r) => r.data),
};

export const decisionsApi = {
  list: () => apiClient.get<DecisionOut[]>('/api/decisions/').then((r) => r.data),
  get: (id: number) => apiClient.get<DecisionOut>(`/api/decisions/${id}`).then((r) => r.data),
  create: (data: DecisionCreate) => apiClient.post<DecisionOut>('/api/decisions/', data).then((r) => r.data),
  update: (id: number, data: DecisionUpdate) =>
    apiClient.patch<DecisionOut>(`/api/decisions/${id}`, data).then((r) => r.data),
  submit: (id: number) => apiClient.post<{ message: string }>(`/api/decisions/${id}/submit`).then((r) => r.data),
  approve: (id: number, data: DecisionApprove) =>
    apiClient.post<DecisionOut>(`/api/decisions/${id}/approve`, data).then((r) => r.data),
  reverse: (id: number, data: DecisionReverse) =>
    apiClient.post<DecisionOut>(`/api/decisions/${id}/reverse`, data).then((r) => r.data),
};

export const impactApi = {
  analyze: (data: ImpactQuery) =>
    apiClient.post<ImpactAnalysisResult>('/api/impact/analyze', data).then((r) => r.data),
  analyzeDecision: (decisionId: number, source_node: string) =>
    apiClient
      .post<ImpactAnalysisResult>(`/api/impact/decisions/${decisionId}/analyze`, null, {
        params: { source_node },
      })
      .then((r) => r.data),
  getDecisionResults: (decisionId: number) =>
    apiClient.get<ImpactAnalysisResult>(`/api/impact/decisions/${decisionId}/results`).then((r) => r.data),
};

export const meetingsApi = {
  list: () => apiClient.get<MeetingOut[]>('/api/meetings/').then((r) => r.data),
  get: (id: number) => apiClient.get<MeetingOut>(`/api/meetings/${id}`).then((r) => r.data),
  create: (data: MeetingCreate) => apiClient.post<MeetingOut>('/api/meetings/', data).then((r) => r.data),
  update: (id: number, data: MeetingUpdate) =>
    apiClient.patch<MeetingOut>(`/api/meetings/${id}`, data).then((r) => r.data),
  cancel: (id: number, reason?: string) =>
    apiClient.post<MeetingOut>(`/api/meetings/${id}/cancel`, { reason }).then((r) => r.data),
  respond: (id: number, response: ParticipantResponse) =>
    apiClient.post<{ message: string }>(`/api/meetings/${id}/respond`, { response }).then((r) => r.data),
};

export const notificationsApi = {
  list: () => apiClient.get<NotificationOut[]>('/api/notifications/').then((r) => r.data),
  unread: () => apiClient.get<NotificationOut[]>('/api/notifications/unread').then((r) => r.data),
  markRead: (id: number) => apiClient.post<{ message: string }>(`/api/notifications/${id}/read`).then((r) => r.data),
  markAllRead: () => apiClient.post<{ message: string }>('/api/notifications/read-all').then((r) => r.data),
};

export const reportsApi = {
  overview: () => apiClient.get<ReportsOverview>('/api/reports/overview').then((r) => r.data),
  project: (id: number) => apiClient.get<ProjectReport>(`/api/reports/project/${id}`).then((r) => r.data),
  myTeam: () => apiClient.get<TeamReport>('/api/reports/my-team').then((r) => r.data),
};

export const auditApi = {
  list: (params?: {
    entity_type?: string;
    entity_id?: number;
    actor_id?: number;
    limit?: number;
    offset?: number;
  }) => apiClient.get<AuditLogOut[]>('/api/audit/', { params }).then((r) => r.data),
};
