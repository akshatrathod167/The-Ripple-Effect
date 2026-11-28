# RippleOps Frontend (INNOVEDAM 2026 PS-02)

Enterprise Work Management & Decision-Impact Platform built with **React, TypeScript, Vite, Tailwind CSS, React Router, Recharts, Lucide React, Axios, and React Hook Form**.

## Getting Started

1. Start the FastAPI backend (`http://localhost:8000`):
   ```bash
   cd backend
   ./scripts/run_dev.sh
   ```
2. Install frontend dependencies and start Vite dev server (`http://localhost:5173`):
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   Vite proxies `/api/*` requests to `http://localhost:8000` by default (configurable via `VITE_API_BASE_URL` in `.env`).

## Production Build

```bash
cd frontend
npm run build
```

## Implemented Modules & Role Workspaces

- **Authentication**: Split-screen Login (`/login`), Employee Registration (`/register`), Password Reset (`/forgot-password`), Remember Me (`localStorage` vs `sessionStorage`), JWT Axios interceptor with automatic `/api/auth/refresh` retry queue, `/api/users/me` role truth, and Protected Routes per role (`manager`, `team_leader`, `employee`).
- **Manager Workspace (`/manager`)**: Operations Overview (`GET /api/reports/overview`), Projects CRUD with multi-department & multi-leader support, Project Metrics, Work Assignments lifecycle, Decisions & Deterministic Ripple Impact Explorer, Meetings scheduling, Departments/Teams/Users RBAC management, Reports, and Audit Trail.
- **Team Leader Workspace (`/leader`)**: Team KPIs (`GET /api/reports/my-team`), Assigned Work acceptance/rejection/clarification & document upload, Task creation/assignment/review, Decisions & Impact Explorer, Meetings RSVP, and My Teams.
- **Employee Workspace (`/employee`)**: Task dashboard, Acknowledge/Progress slider/Blocker reporting/Submission, Decisions & Impact Explorer, Meetings RSVP, and read-only Projects view.

## Observed Backend Gaps (Untouched per Constraints)

The existing `backend/` folder was kept completely intact. The following backend limitations were observed and handled gracefully in the UI:
1. **`GET /api/users/` requires Manager role**: Team Leaders cannot fetch the user directory when assigning `assignee_ids` to tasks; the UI provides a numeric User ID input for Team Leaders while Managers get a full selectable user list.
2. **`ProjectOut` omits `department_ids` and `leader_ids`**: `POST /api/projects/` and `PATCH /api/projects/{id}` accept `department_ids` and `leader_ids`, but `ProjectOut` does not serialize them back in responses.
3. **`TeamOut` omits team members & no `GET /api/teams/{team_id}/members` or `DELETE /api/teams/{team_id}`**: The UI supports `POST /api/teams/{id}/members` and `DELETE /api/teams/{id}/members/{user_id}` without displaying existing member lists.
4. **`WorkOut` omits `rejection_reason`, `clarification_note`, and `documents`**: `PATCH /api/work/{id}/status` and `POST /api/work/{id}/documents` persist these fields, but `WorkOut` does not return them in list/get payloads, and there is no `GET /api/work/{id}/documents` download/list endpoint.
5. **`TaskOut` omits `assignees`, `blocker_note`, `submission_note`, and `review_note`**: Actions submit these notes properly, while `TaskOut` exposes `status` and `progress_pct`.
6. **No dependency creation endpoint**: `/api/impact/analyze` traverses the PS-02 Excel file (`PS02_DATASET_PATH`) and `dependencies` table, but there is no REST router to create/list `Dependency` rows from the frontend.
7. **No `GET /api/projects/` scoping for Team Leaders/Employees**: The backend router returns all projects for all authenticated roles.
