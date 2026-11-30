export type UserRole = 'manager' | 'team_leader' | 'employee';

export type ProjectStatus = 'draft' | 'active' | 'on_hold' | 'completed' | 'cancelled';

export type WorkStatus =
  | 'draft'
  | 'published'
  | 'accepted'
  | 'rejected'
  | 'in_progress'
  | 'pending_review'
  | 'completed'
  | 'cancelled'
  | 'clarification_requested';

export type TaskStatus =
  | 'pending'
  | 'acknowledged'
  | 'in_progress'
  | 'blocked'
  | 'pending_review'
  | 'corrections_needed'
  | 'completed'
  | 'cancelled';

export type DecisionStatus =
  | 'draft'
  | 'pending_approval'
  | 'approved'
  | 'rejected'
  | 'reversed';

export type MeetingStatus = 'scheduled' | 'cancelled' | 'completed';
export type ParticipantResponse = 'pending' | 'accepted' | 'declined';

export type NotificationType =
  | 'work_assigned'
  | 'work_accepted'
  | 'work_rejected'
  | 'task_assigned'
  | 'deadline_changed'
  | 'task_overdue'
  | 'meeting_invited'
  | 'meeting_changed'
  | 'meeting_cancelled'
  | 'decision_approved'
  | 'decision_reversed'
  | 'deliverable_reviewed'
  | 'clarification_requested'
  | 'blocker_reported';

// Auth
export interface RegisterRequest {
  email: string;
  full_name: string;
  password: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface TokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
}

export interface PasswordResetRequest {
  email: string;
}

export interface PasswordResetRequestResponse {
  message: string;
  debug_token?: string | null;
}

export interface PasswordResetConfirm {
  token: string;
  new_password: string;
}

// Users
export interface UserOut {
  id: number;
  email: string;
  full_name: string;
  role: UserRole;
  department_id: number | null;
  is_active: boolean;
  is_verified: boolean;
  created_at: string;
}

export interface UserUpdate {
  full_name?: string;
  department_id?: number | null;
}

export interface UserAdminCreate {
  email: string;
  full_name: string;
  password: string;
  role: UserRole;
  department_id?: number | null;
  is_active?: boolean;
}

// Departments
export interface DepartmentCreate {
  name: string;
  description?: string;
}

export interface DepartmentUpdate {
  name?: string;
  description?: string;
}

export interface DepartmentOut {
  id: number;
  name: string;
  description: string | null;
  created_at: string;
}

// Teams
export interface TeamCreate {
  name: string;
  department_id: number;
  leader_id?: number | null;
  description?: string;
}

export interface TeamUpdate {
  name?: string;
  leader_id?: number | null;
  description?: string;
}

export interface TeamOut {
  id: number;
  name: string;
  department_id: number;
  leader_id: number | null;
  description: string | null;
  created_at: string;
}

export interface TeamMemberOut {
  id: number;
  full_name: string;
  email: string;
  role: string;
  team_id: number | null;
  team_name: string | null;
  teams: string[];
  is_active: boolean;
}

// Projects
export interface ProjectCreate {
  title: string;
  description?: string;
  start_date?: string | null;
  end_date?: string | null;
  department_ids: number[];
  leader_ids: number[];
}

export interface ProjectUpdate {
  title?: string;
  description?: string;
  status?: ProjectStatus;
  start_date?: string | null;
  end_date?: string | null;
  department_ids?: number[];
  leader_ids?: number[];
}

export interface ProjectOut {
  id: number;
  title: string;
  description: string | null;
  manager_id: number | null;
  status: ProjectStatus;
  start_date: string | null;
  end_date: string | null;
  created_at: string;
}

// Work Assignments
export interface WorkCreate {
  project_id: number;
  title: string;
  description?: string;
  assigned_to_leader_id?: number | null;
  deadline?: string | null;
  priority?: string;
}

export interface WorkUpdate {
  title?: string;
  description?: string;
  assigned_to_leader_id?: number | null;
  deadline?: string | null;
  priority?: string;
}

export interface WorkStatusUpdate {
  status: WorkStatus;
  reason?: string;
}

export interface WorkOut {
  id: number;
  project_id: number;
  title: string;
  description: string | null;
  assigned_to_leader_id: number | null;
  assigned_by_id: number | null;
  status: WorkStatus;
  deadline: string | null;
  priority: string | null;
  created_at: string;
}

// Tasks
export interface TaskCreate {
  work_assignment_id: number;
  parent_task_id?: number | null;
  title: string;
  description?: string;
  deadline?: string | null;
  assignee_ids: number[];
}

export interface TaskUpdate {
  title?: string;
  description?: string;
  deadline?: string | null;
  status?: TaskStatus;
  progress_pct?: number;
}

export interface TaskOut {
  id: number;
  work_assignment_id: number;
  parent_task_id: number | null;
  title: string;
  description: string | null;
  created_by_id: number | null;
  status: TaskStatus;
  deadline: string | null;
  progress_pct: number;
  created_at: string;
}

// Decisions
export interface DecisionCreate {
  title: string;
  description?: string;
  project_id?: number | null;
}

export interface DecisionUpdate {
  title?: string;
  description?: string;
}

export interface DecisionApprove {
  approved: boolean;
  reason?: string;
}

export interface DecisionReverse {
  reversal_reason: string;
}

export interface DecisionOut {
  id: number;
  title: string;
  description: string | null;
  created_by_id: number | null;
  approved_by_id: number | null;
  status: DecisionStatus;
  project_id: number | null;
  reversal_reason: string | null;
  reverses_id?: string | null;
  root_work_id?: string | null;
  created_at: string;
  approved_at: string | null;
}

// Impact Analysis
export interface ImpactQuery {
  source_node: string;
  max_depth: number;
}

export interface ImpactNodeResult {
  node: string;
  impact_level: 'direct' | 'indirect' | 'root';
  path: string[];
  responsible_employee: string | null;
  responsible_leader: string | null;
  is_confidential: boolean;
  status?: string;
  notify_owner?: boolean;
  redacted_context?: string | null;
}

export interface ImpactAnalysisResult {
  source_node: string;
  total_impacted: number;
  direct_count: number;
  indirect_count: number;
  impacts: ImpactNodeResult[];
  cycles_detected: boolean;
  message: string | null;
}

// Meetings
export interface MeetingCreate {
  title: string;
  description?: string;
  scheduled_at: string;
  duration_minutes: number;
  location?: string;
  meeting_link?: string;
  project_id?: number | null;
  participant_ids: number[];
  team_ids: number[];
}

export interface MeetingUpdate {
  title?: string;
  description?: string;
  scheduled_at?: string;
  duration_minutes?: number;
  location?: string;
  meeting_link?: string;
}

export interface MeetingOut {
  id: number;
  title: string;
  description: string | null;
  organizer_id: number | null;
  status: MeetingStatus;
  scheduled_at: string;
  duration_minutes: number;
  location: string | null;
  meeting_link: string | null;
  project_id: number | null;
  created_at: string;
}

// Notifications
export interface NotificationOut {
  id: number;
  type: NotificationType;
  title: string;
  message: string;
  is_read: boolean;
  extra_data: Record<string, unknown> | null;
  created_at: string;
  read_at: string | null;
}

// Reports
export interface ReportsOverview {
  total_projects: number;
  active_projects: number;
  total_work_assignments: number;
  total_tasks: number;
  tasks_completed: number;
  tasks_blocked: number;
  total_users: number;
}

export interface ProjectReport {
  project_id: number;
  title: string;
  status: string;
  total_work_assignments: number;
  total_tasks: number;
  avg_progress_pct: number;
  tasks_by_status: Record<TaskStatus, number>;
}

export interface TeamReport {
  tasks_created: number;
  tasks_by_status: Record<TaskStatus, number>;
  avg_progress: number;
}

// Audit Logs
export interface AuditLogOut {
  id: number;
  actor_id: number | null;
  action: string;
  entity_type: string | null;
  entity_id: number | null;
  changes: Record<string, unknown> | null;
  created_at: string;
}
