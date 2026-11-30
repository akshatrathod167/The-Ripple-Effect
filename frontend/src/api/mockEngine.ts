import type { InternalAxiosRequestConfig, AxiosResponse } from 'axios';
import rawData from '../data/ps02_data.json';
import type {
  DecisionOut,
  ImpactAnalysisResult,
  ImpactNodeResult,
  MeetingOut,
  ProjectOut,
  TaskOut,
  TeamMemberOut,
  TeamOut,
  UserOut,
  WorkOut,
} from '../types/api';

// Initial dataset from JSON
const { Employees, Work_Items, Dependencies, Decisions } = rawData as {
  Employees: Array<{ employee_id: string; team: string; role: string; manager_id: string; clearance: string }>;
  Work_Items: Array<{ work_id: string; program_id: string; deliverable: string; owner_id: string; team: string; status: string; due_date: string; visibility: string }>;
  Dependencies: Array<{ dependent_work_id: string; prerequisite_work_id: string; relationship: string }>;
  Decisions: Array<{ decision_id: string; timestamp: string; program_id: string; root_work_id: string; decider_id: string; decision_type: string; status: string; visibility: string; reverses_id: string; decision_text: string }>;
  Rules: Array<{ rule: string; description: string }>;
};

// Local storage key for persistent mock state
const STORAGE_KEY = 'rippleops_mock_db_v1';

interface MockDatabase {
  users: UserOut[];
  projects: ProjectOut[];
  works: WorkOut[];
  tasks: TaskOut[];
  decisions: DecisionOut[];
  teams: TeamOut[];
  teamMembers: Array<{ team_id: number; user_id: number }>;
  meetings: MeetingOut[];
  notifications: Array<{ id: number; user_id: number; title: string; message: string; type: string; is_read: boolean; created_at: string }>;
  auditLogs: Array<{ id: number; actor_id: number; action: string; entity_type: string; entity_id: number; changes?: unknown; created_at: string }>;
  activeUserId: number;
}

function initDatabase(): MockDatabase {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    try {
      return JSON.parse(saved);
    } catch {
      // Fall through to initial state
    }
  }

  // 1. Users
  const users: UserOut[] = [
    {
      id: 1,
      email: 'manager@rippleops.demo',
      full_name: 'Aarav Mehta',
      role: 'manager',
      department_id: 1,
      is_active: true,
      is_verified: true,
      created_at: '2026-09-01T00:00:00Z',
    },
    {
      id: 2,
      email: 'leader@rippleops.demo',
      full_name: 'Priya Nair',
      role: 'team_leader',
      department_id: 2,
      is_active: true,
      is_verified: true,
      created_at: '2026-09-01T00:00:00Z',
    },
    {
      id: 3,
      email: 'employee@rippleops.demo',
      full_name: 'Rohan Kapoor',
      role: 'employee',
      department_id: 2,
      is_active: true,
      is_verified: true,
      created_at: '2026-09-01T00:00:00Z',
    },
  ];

  const empIdToUserId = new Map<string, number>();
  empIdToUserId.set('DEMO_MGR', 1);
  empIdToUserId.set('DEMO_LEADER', 2);
  empIdToUserId.set('DEMO_EMP', 3);

  Employees.forEach((emp, index) => {
    const id = index + 4;
    empIdToUserId.set(emp.employee_id, id);
    const roleStr = emp.role.toLowerCase();
    const role = roleStr === 'manager' ? 'manager' : roleStr === 'specialist' ? 'team_leader' : 'employee';
    users.push({
      id,
      email: `${emp.employee_id.toLowerCase()}@rippleops.demo`,
      full_name: `${emp.team} ${emp.role} (${emp.employee_id})`,
      role,
      department_id: Math.floor(index / 3) + 1,
      is_active: true,
      is_verified: true,
      created_at: '2026-09-01T00:00:00Z',
    });
  });

  // 2. Teams
  const uniqueTeams = Array.from(new Set(Employees.map((e) => e.team)));
  const teams: TeamOut[] = uniqueTeams.map((name, i) => {
    const leaderEmp = Employees.find((e) => e.team === name && e.role.toLowerCase() === 'specialist');
    const leaderId = leaderEmp ? empIdToUserId.get(leaderEmp.employee_id) ?? 2 : 2;
    return {
      id: i + 1,
      name: `${name} Team`,
      department_id: i + 1,
      leader_id: leaderId,
      description: `Functional team responsible for ${name} operations`,
      created_at: '2026-09-01T00:00:00Z',
    };
  });

  // 3. Team Members
  const teamMembers: Array<{ team_id: number; user_id: number }> = [];
  Employees.forEach((emp) => {
    const teamIndex = uniqueTeams.indexOf(emp.team);
    const userId = empIdToUserId.get(emp.employee_id);
    if (teamIndex >= 0 && userId) {
      teamMembers.push({ team_id: teamIndex + 1, user_id: userId });
    }
  });
  // Add demo users to team 2
  teamMembers.push({ team_id: 2, user_id: 2 });
  teamMembers.push({ team_id: 2, user_id: 3 });

  // 4. Projects (Programs P001 - P012)
  const uniquePrograms = Array.from(new Set(Work_Items.map((w) => w.program_id)));
  const projects: ProjectOut[] = uniquePrograms.map((pid, idx) => ({
    id: idx + 1,
    title: `[${pid}] Strategic Initiative ${pid}`,
    description: `Enterprise delivery program ${pid} under PS-02 challenge.`,
    status: 'active',
    manager_id: 1,
    start_date: '2026-09-01',
    end_date: '2026-12-31',
    created_at: '2026-09-01T00:00:00Z',
  }));

  // 5. Work Items
  const works: WorkOut[] = Work_Items.map((w, idx) => {
    const pIdx = uniquePrograms.indexOf(w.program_id);
    const projId = pIdx >= 0 ? pIdx + 1 : 1;
    const ownerUserId = empIdToUserId.get(w.owner_id);
    const status = w.status.toLowerCase() === 'closed' ? 'completed' : 'accepted';
    return {
      id: idx + 1,
      project_id: projId,
      title: `[${w.work_id}] ${w.deliverable} - ${w.team}`,
      description: `Deliverable: ${w.deliverable} | Owner: ${w.owner_id} | Visibility: ${w.visibility}`,
      assigned_to_leader_id: ownerUserId ?? 2,
      assigned_by_id: 1,
      status,
      deadline: w.due_date || '2026-12-31',
      priority: w.visibility.toLowerCase() === 'confidential' ? 'high' : 'medium',
      created_at: '2026-09-01T00:00:00Z',
    };
  });

  // 6. Decisions
  const decisions: DecisionOut[] = Decisions.map((d, idx) => {
    const pIdx = uniquePrograms.indexOf(d.program_id);
    const projId = pIdx >= 0 ? pIdx + 1 : 1;
    const deciderUserId = empIdToUserId.get(d.decider_id) ?? 1;
    const status = d.status.toLowerCase() === 'approved' ? 'approved' : 'draft';
    return {
      id: idx + 1,
      title: `[${d.decision_id}] ${d.decision_type} on ${d.root_work_id}`,
      description: d.decision_text,
      created_by_id: deciderUserId,
      approved_by_id: status === 'approved' ? deciderUserId : null,
      status,
      project_id: projId,
      reversal_reason: d.reverses_id ? `Reverses ${d.reverses_id}` : null,
      created_at: d.timestamp ? d.timestamp.replace(' ', 'T') + 'Z' : '2026-09-20T10:00:00Z',
      approved_at: status === 'approved' ? '2026-09-20T10:00:00Z' : null,
    };
  });

  // 7. Initial Tasks
  const tasks: TaskOut[] = [
    {
      id: 1,
      work_assignment_id: 1,
      title: 'Architect API gateway authorization contracts',
      description: 'Implement token validation and RBAC checks across services.',
      status: 'in_progress',
      deadline: '2026-12-15',
      created_by_id: 2,
      parent_task_id: null,
      progress_pct: 65,
      created_at: '2026-09-02T00:00:00Z',
    },
  ];

  const db: MockDatabase = {
    users,
    projects,
    works,
    tasks,
    decisions,
    teams,
    teamMembers,
    meetings: [
      {
        id: 1,
        title: 'PS-02 Dependency Impact Sync',
        description: 'Review cascade propagation from B001 to B010',
        scheduled_at: '2026-11-29T09:04:00Z',
        duration_minutes: 30,
        status: 'scheduled',
        organizer_id: 2,
        project_id: 1,
        location: 'HQ Room 4',
        meeting_link: 'https://meet.google.com/ps02-impact',
        created_at: '2026-11-20T10:00:00Z',
      },
    ],
    notifications: [
      {
        id: 1,
        user_id: 1,
        title: 'Decision Approved',
        message: 'Decision B001 on W002 has been approved. Downstream work items notified.',
        type: 'decision_approved',
        is_read: false,
        created_at: '2026-09-20T10:00:00Z',
      },
      {
        id: 2,
        user_id: 2,
        title: 'New Work Assignment',
        message: 'Work package W001 has been assigned to your team leadership.',
        type: 'work_assigned',
        is_read: false,
        created_at: '2026-09-08T09:00:00Z',
      },
    ],
    auditLogs: [
      {
        id: 1,
        actor_id: 1,
        action: 'approve_decision',
        entity_type: 'Decision',
        entity_id: 1,
        created_at: '2026-09-20T10:00:00Z',
      },
    ],
    activeUserId: 1,
  };

  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  return db;
}

let db = initDatabase();

function saveDb() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}

// Deterministic BFS Impact Analysis following PS-02 Rules R1-R5
export function runMockImpactAnalysis(sourceNode: string, maxDepth = 10): ImpactAnalysisResult {
  // Build directed graph: prerequisite_work_id -> dependent_work_id (Rule R2)
  const adj = new Map<string, string[]>();
  Dependencies.forEach((dep) => {
    const src = dep.prerequisite_work_id;
    const tgt = dep.dependent_work_id;
    if (!adj.has(src)) adj.set(src, []);
    adj.get(src)!.push(tgt);
  });

  // Rule R2: Include root
  const rootInfo = Work_Items.find((w) => w.work_id === sourceNode);
  const rootOwner = rootInfo?.owner_id;
  const rootEmp = Employees.find((e) => e.employee_id === rootOwner);
  const rootMgr = rootEmp?.manager_id;
  const rootConf = rootInfo?.visibility.toLowerCase() === 'confidential';
  const rootStatus = rootInfo?.status ?? 'Open';

  const impacts: ImpactNodeResult[] = [
    {
      node: sourceNode,
      impact_level: 'root',
      path: [sourceNode],
      responsible_employee: rootOwner ?? null,
      responsible_leader: rootMgr ?? null,
      is_confidential: Boolean(rootConf),
      status: rootStatus,
      notify_owner: rootStatus.toLowerCase() !== 'closed',
      redacted_context: rootConf
        ? `Confidential operational action on ${sourceNode}. Proceed with protocol review.`
        : null,
    },
  ];
  const visited = new Set<string>([sourceNode]);

  if (!adj.has(sourceNode)) {
    return {
      source_node: sourceNode,
      total_impacted: 1,
      direct_count: 0,
      indirect_count: 0,
      impacts,
      cycles_detected: false,
      message: `Node '${sourceNode}' has no downstream dependents. Root included per Rule R2.`,
    };
  }

  const queue: Array<{ node: string; path: string[]; depth: number }> = [
    { node: sourceNode, path: [sourceNode], depth: 0 },
  ];

  while (queue.length > 0) {
    const { node, path, depth } = queue.shift()!;
    if (depth >= maxDepth) continue;

    const neighbors = adj.get(node) || [];
    for (const neighbor of neighbors) {
      if (visited.has(neighbor)) continue;
      visited.add(neighbor);

      const wInfo = Work_Items.find((w) => w.work_id === neighbor);
      const isConf = wInfo?.visibility.toLowerCase() === 'confidential';
      const owner = wInfo?.owner_id;
      const empInfo = Employees.find((e) => e.employee_id === owner);
      const mgr = empInfo?.manager_id;
      const itemStatus = wInfo?.status ?? 'Open';

      const newPath = [...path, neighbor];
      const level = depth === 0 ? 'direct' : 'indirect';

      // Rule R3: Notify distinct owners of open affected work; traverse closed work without owner notification
      const notifyOwner = itemStatus.toLowerCase() !== 'closed';

      // Rule R4: Confidential decisions/actions are redacted for Internal clearance
      const redactedContext = isConf
        ? `Confidential operational action on ${neighbor}. Proceed with protocol review.`
        : null;

      impacts.push({
        node: neighbor,
        impact_level: level,
        path: newPath,
        responsible_employee: owner ?? null,
        responsible_leader: mgr ?? null,
        is_confidential: Boolean(isConf),
        status: itemStatus,
        notify_owner: notifyOwner,
        redacted_context: redactedContext,
      });

      // Rule R3: Continue traversing closed work
      if (!isConf) {
        queue.push({ node: neighbor, path: newPath, depth: depth + 1 });
      }
    }
  }

  const directCount = impacts.filter((i) => i.impact_level === 'direct').length;
  const indirectCount = impacts.filter((i) => i.impact_level === 'indirect').length;

  return {
    source_node: sourceNode,
    total_impacted: impacts.length,
    direct_count: directCount,
    indirect_count: indirectCount,
    impacts,
    cycles_detected: false,
    message: null,
  };
}

export function handleMockRequest(config: InternalAxiosRequestConfig | undefined): AxiosResponse | null {
  if (!config || !config.url) return null;

  const method = (config.method ?? 'get').toLowerCase();
  const rawUrl = config.url.replace(/^https?:\/\/[^/]+/, '');
  const url = rawUrl.split('?')[0];
  let body: Record<string, any> = {};
  if (typeof config.data === 'string') {
    try {
      body = JSON.parse(config.data || '{}');
    } catch {
      body = {};
    }
  } else if (config.data && typeof config.data === 'object') {
    body = config.data;
  }

  // 1. Auth: Login
  if (url === '/api/auth/login' && method === 'post') {
    const email = (body.email || '').trim().toLowerCase();
    let found = db.users.find((u) => u.email.toLowerCase() === email);

    // If not found, default to manager if contains manager, leader if contains leader, else employee
    if (!found) {
      const role = email.includes('manager') ? 'manager' : email.includes('leader') ? 'team_leader' : 'employee';
      found = {
        id: db.users.length + 1,
        email,
        full_name: email.split('@')[0].toUpperCase(),
        role,
        department_id: 1,
        is_active: true,
        is_verified: true,
        created_at: new Date().toISOString(),
      };
      db.users.push(found);
    }

    db.activeUserId = found.id;
    saveDb();

    return {
      data: {
        access_token: `mock_jwt_token_${found.id}_${Date.now()}`,
        refresh_token: `mock_refresh_token_${found.id}_${Date.now()}`,
        token_type: 'bearer',
      },
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
    };
  }

  // 2. Auth: Register
  if (url === '/api/auth/register' && method === 'post') {
    const newUser: UserOut = {
      id: db.users.length + 1,
      email: body.email.toLowerCase(),
      full_name: body.full_name,
      role: 'employee',
      department_id: body.department_id ?? null,
      is_active: true,
      is_verified: true,
      created_at: new Date().toISOString(),
    };
    db.users.push(newUser);
    saveDb();
    return { data: { message: 'Registered successfully', user_id: newUser.id }, status: 201, statusText: 'Created', headers: {}, config };
  }

  // 3. Auth: Logout
  if (url === '/api/auth/logout' && method === 'post') {
    return { data: { message: 'Logged out' }, status: 200, statusText: 'OK', headers: {}, config };
  }

  // 4. Auth: Refresh
  if (url === '/api/auth/refresh' && method === 'post') {
    return {
      data: {
        access_token: `mock_jwt_token_${db.activeUserId}_${Date.now()}`,
        refresh_token: `mock_refresh_token_${db.activeUserId}_${Date.now()}`,
        token_type: 'bearer',
      },
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
    };
  }

  // 5. Users: Me
  if (url === '/api/users/me' && method === 'get') {
    const active = db.users.find((u) => u.id === db.activeUserId) || db.users[0];
    return { data: active, status: 200, statusText: 'OK', headers: {}, config };
  }

  // 6. Users: List & Create
  if (url === '/api/users/' && method === 'get') {
    return { data: db.users, status: 200, statusText: 'OK', headers: {}, config };
  }
  if (url === '/api/users/' && method === 'post') {
    const created: UserOut = {
      id: db.users.length + 1,
      email: body.email.toLowerCase(),
      full_name: body.full_name,
      role: body.role,
      department_id: body.department_id ?? null,
      is_active: true,
      is_verified: true,
      created_at: new Date().toISOString(),
    };
    db.users.unshift(created);
    saveDb();
    return { data: created, status: 201, statusText: 'Created', headers: {}, config };
  }

  // 7. Users: Update Role
  if (url.match(/\/api\/users\/\d+\/role/) && method === 'patch') {
    const id = Number(url.split('/')[3]);
    const target = db.users.find((u) => u.id === id);
    if (target) {
      target.role = body.role;
      saveDb();
      return { data: target, status: 200, statusText: 'OK', headers: {}, config };
    }
  }

  // 8. Users: Toggle active
  if (url.match(/\/api\/users\/\d+\/activate/) && method === 'patch') {
    const id = Number(url.split('/')[3]);
    const target = db.users.find((u) => u.id === id);
    if (target) {
      target.is_active = Boolean(body.is_active);
      saveDb();
      return { data: target, status: 200, statusText: 'OK', headers: {}, config };
    }
  }

  // 9. Projects
  if (url === '/api/projects/' && method === 'get') {
    return { data: db.projects, status: 200, statusText: 'OK', headers: {}, config };
  }
  if (url === '/api/projects/' && method === 'post') {
    const created: ProjectOut = {
      id: db.projects.length + 1,
      title: body.title,
      description: body.description ?? null,
      status: 'active',
      manager_id: db.activeUserId,
      start_date: body.start_date ?? '2026-09-01',
      end_date: body.end_date ?? '2026-12-31',
      created_at: new Date().toISOString(),
    };
    db.projects.unshift(created);
    saveDb();
    return { data: created, status: 201, statusText: 'Created', headers: {}, config };
  }

  // 10. Work Assignments
  if (url === '/api/work/' && method === 'get') {
    return { data: db.works, status: 200, statusText: 'OK', headers: {}, config };
  }
  if (url === '/api/work/' && method === 'post') {
    const created: WorkOut = {
      id: db.works.length + 1,
      project_id: body.project_id,
      title: body.title,
      description: body.description ?? null,
      assigned_to_leader_id: body.assigned_to_leader_id ?? 2,
      assigned_by_id: db.activeUserId,
      status: 'published',
      deadline: body.deadline ?? null,
      priority: body.priority ?? 'medium',
      created_at: new Date().toISOString(),
    };
    db.works.unshift(created);
    saveDb();
    return { data: created, status: 201, statusText: 'Created', headers: {}, config };
  }
  if (url.match(/\/api\/work\/\d+\/status/) && method === 'patch') {
    const id = Number(url.split('/')[3]);
    const target = db.works.find((w) => w.id === id);
    if (target) {
      target.status = body.status;
      saveDb();
      return { data: target, status: 200, statusText: 'OK', headers: {}, config };
    }
  }

  // 11. Teams & Members
  if (url === '/api/teams/' && method === 'get') {
    return { data: db.teams, status: 200, statusText: 'OK', headers: {}, config };
  }
  if (url === '/api/teams/my-members' && method === 'get') {
    // Return all associates or authorized members
    const members: TeamMemberOut[] = db.users
      .filter((u) => u.role === 'employee')
      .map((u) => ({
        id: u.id,
        full_name: u.full_name,
        email: u.email,
        role: u.role,
        team_id: u.department_id ?? 1,
        team_name: db.teams.find((t) => t.id === u.department_id)?.name || 'General Team',
        teams: [db.teams.find((t) => t.id === u.department_id)?.name || 'General Team'],
        is_active: u.is_active,
      }));
    return { data: members, status: 200, statusText: 'OK', headers: {}, config };
  }
  if (url === '/api/teams/' && method === 'post') {
    const created: TeamOut = {
      id: db.teams.length + 1,
      name: body.name,
      department_id: body.department_id || 1,
      leader_id: body.leader_id || null,
      description: body.description || null,
      created_at: new Date().toISOString(),
    };
    db.teams.unshift(created);
    saveDb();
    return { data: created, status: 201, statusText: 'Created', headers: {}, config };
  }
  if (url.match(/\/api\/teams\/\d+\/members/) && method === 'post') {
    const teamId = Number(url.split('/')[3]);
    const userIds: number[] = body.user_ids || [];
    userIds.forEach((uid) => {
      if (!db.teamMembers.some((m) => m.team_id === teamId && m.user_id === uid)) {
        db.teamMembers.push({ team_id: teamId, user_id: uid });
      }
    });
    saveDb();
    return { data: { added: userIds }, status: 200, statusText: 'OK', headers: {}, config };
  }

  // 12. Tasks
  if (url === '/api/tasks/' && method === 'get') {
    return { data: db.tasks, status: 200, statusText: 'OK', headers: {}, config };
  }
  if (url === '/api/tasks/' && method === 'post') {
    const created: TaskOut = {
      id: db.tasks.length + 1,
      work_assignment_id: body.work_assignment_id,
      title: body.title,
      description: body.description || null,
      status: 'pending',
      deadline: body.deadline || null,
      created_by_id: db.activeUserId,
      parent_task_id: body.parent_task_id || null,
      progress_pct: 0,
      created_at: new Date().toISOString(),
    };
    db.tasks.unshift(created);
    saveDb();
    return { data: created, status: 201, statusText: 'Created', headers: {}, config };
  }

  // 13. Decisions
  if (url === '/api/decisions/' && method === 'get') {
    return { data: db.decisions, status: 200, statusText: 'OK', headers: {}, config };
  }
  if (url === '/api/decisions/' && method === 'post') {
    const created: DecisionOut = {
      id: db.decisions.length + 1,
      title: body.title,
      description: body.description || null,
      created_by_id: db.activeUserId,
      approved_by_id: null,
      status: 'draft',
      project_id: body.project_id || 1,
      reversal_reason: null,
      created_at: new Date().toISOString(),
      approved_at: null,
    };
    db.decisions.unshift(created);
    saveDb();
    return { data: created, status: 201, statusText: 'Created', headers: {}, config };
  }
  if (url.match(/\/api\/decisions\/\d+\/submit/) && method === 'post') {
    const id = Number(url.split('/')[3]);
    const target = db.decisions.find((d) => d.id === id);
    if (target) {
      target.status = 'pending_approval';
      saveDb();
    }
    return { data: { message: 'Submitted for approval' }, status: 200, statusText: 'OK', headers: {}, config };
  }
  if (url.match(/\/api\/decisions\/\d+\/approve/) && method === 'post') {
    const id = Number(url.split('/')[3]);
    const target = db.decisions.find((d) => d.id === id);
    if (target) {
      target.status = body.approved ? 'approved' : 'rejected';
      target.approved_by_id = db.activeUserId;
      saveDb();
      return { data: target, status: 200, statusText: 'OK', headers: {}, config };
    }
  }
  if (url.match(/\/api\/decisions\/\d+\/reverse/) && method === 'post') {
    const id = Number(url.split('/')[3]);
    const target = db.decisions.find((d) => d.id === id);
    if (target) {
      target.status = 'reversed';
      target.reversal_reason = body.reversal_reason || 'Reversed by manager';
      saveDb();
      return { data: target, status: 200, statusText: 'OK', headers: {}, config };
    }
  }

  // 14. Impact Analysis (Deterministic BFS Engine)
  if (url === '/api/impact/analyze' && method === 'post') {
    const source = body.source_node || 'W001';
    const result = runMockImpactAnalysis(source, body.max_depth || 10);
    return { data: result, status: 200, statusText: 'OK', headers: {}, config };
  }
  if (url.match(/\/api\/impact\/decisions\/\d+\/results/) && method === 'get') {
    const id = Number(url.split('/')[4]);
    const dec = db.decisions.find((d) => d.id === id) || db.decisions[0];
    const match = dec.title.match(/W\d+/);
    const rootNode = match ? match[0] : 'W002';
    const result = runMockImpactAnalysis(rootNode, 10);
    return { data: result, status: 200, statusText: 'OK', headers: {}, config };
  }

  // 15. Reports & Dashboards
  if (url === '/api/reports/overview' && method === 'get') {
    return {
      data: {
        total_projects: db.projects.length,
        total_work_assignments: db.works.length,
        total_tasks: db.tasks.length,
        total_decisions: db.decisions.length,
        pending_approvals: db.decisions.filter((d) => d.status === 'draft' || d.status === 'pending_approval').length,
        work_by_status: {
          accepted: db.works.filter((w) => w.status === 'accepted').length,
          completed: db.works.filter((w) => w.status === 'completed').length,
          published: db.works.filter((w) => w.status === 'published').length,
        },
      },
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
    };
  }
  if (url === '/api/reports/my-team' && method === 'get') {
    return {
      data: {
        team_name: 'Core Platform Squad',
        total_members: db.users.filter((u) => u.role === 'employee').length,
        tasks_created: db.tasks.length,
        avg_progress: 65,
        tasks_by_status: {
          in_progress: 1,
          completed: 0,
          blocked: 0,
        },
      },
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
    };
  }
  if (url === '/api/reports/my-work' && method === 'get') {
    return {
      data: {
        assigned_tasks: db.tasks.length,
        completed_tasks: 0,
        in_progress_tasks: 1,
        blocked_tasks: 0,
        upcoming_deadlines: 1,
      },
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
    };
  }

  // 16. Meetings & Notifications & Audit
  if (url === '/api/meetings/' && method === 'get') {
    return { data: db.meetings, status: 200, statusText: 'OK', headers: {}, config };
  }
  if (url === '/api/notifications/' && method === 'get') {
    return { data: db.notifications, status: 200, statusText: 'OK', headers: {}, config };
  }
  if (url === '/api/audit/' && method === 'get') {
    return { data: db.auditLogs, status: 200, statusText: 'OK', headers: {}, config };
  }

  return null;
}
