# RippleOps

Enterprise Work Management & Decision-Impact Platform for INNOVEDAM 2026 

---

## INNOVEDAM 2026 — PS-02 Ripple Effect Specification

### Purpose & Data Policy
- **Purpose**: Identify direct and indirect affected work and recipients; distinguish draft and approved decisions.
- **Data Policy**: Synthetic / Participant fictional operational records; no real company or employee data.
- **Time Convention**: ISO local timestamps (IST); durations in minutes.
- **Usage**: Join using stable IDs; blanks mean unknown or not applicable.

### Dataset Composition
| Sheet / Entity | Rows (Excluding Header) | Description |
|---|---|---|
| **Employees** | 30 | 10 Departments/Teams across Product, Engineering, Design, Marketing, Sales, Support, Finance, Legal, Operations, Security |
| **Work_Items** | 120 | Deliverables across Programs P001–P012 (Scope, Build, QA, Launch assets, etc.) with Open and Closed states |
| **Dependencies** | 132 | Directed prerequisite-to-dependent transitive relationships (`prerequisite_work_id -> dependent_work_id`) |
| **Decisions** | 60 | Decisions B001–B060 across 12 programs (Budget revision, Reschedule, Cancel, Suspend, Scope change, Reverse) |
| **Rules** | 5 | Deterministic Decision-Impact Engine Rules R1–R5 |

### Deterministic Governance Rules (R1 – R5)
- **Rule R1**: **Only approved decisions trigger actions.** Draft decisions remain isolated and never trigger notifications or downstream execution.
- **Rule R2**: **Follow prerequisite to dependent transitively; include root.** The traversal algorithm follows directed edges (`prerequisite_work_id -> dependent_work_id`) and includes the origin root node in the affected scope.
- **Rule R3**: **Notify distinct owners of open affected work; traverse closed work but do not notify its owner for that item.** Traversal passes through closed items to reach subsequent work, but notification alerts are only dispatched to owners of open items.
- **Rule R4**: **Confidential decisions are redacted for Internal clearance; provide safe action context.** For users with Internal clearance, confidential decisions are masked (`[REDACTED]`) and provided with safe protocol context (`Confidential operational action on {work_id}. Proceed with protocol review.`).
- **Rule R5**: **Reversals withdraw/review actions of referenced decision using same affected scope.** Decisions referencing a `reverses_id` target the exact affected scope of the original decision to withdraw/review prior instructions.

---

## Architecture Overview

- **Frontend**: Vite + React 18 + TypeScript + Tailwind CSS 
- **Backend**: Python 3.9+ + FastAPI + PostgreSQL 16 + SQLAlchemy + Alembic 
- **Impact Analysis Engine**: Deterministic BFS graph analysis engine for directed dependencies 

---

## Quick Start

### 1. Database & Backend Setup

```bash
# Start PostgreSQL (Homebrew)
brew services start postgresql@16

# Navigate to backend
cd backend

# Create .env
cp .env.example .env

# Install dependencies
pip install -r requirements.txt
pip install 'pydantic[email]' 'bcrypt==4.1.3'

# Run migrations
alembic upgrade head

# Start backend server
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```


---

### 2. Frontend Setup

```bash
# Navigate to frontend
cd frontend

# Create .env
cp .env.example .env

# Install dependencies
npm install

# Start development server
npm run dev
```
Frontend will be accessible at:
- Web App: http://localhost:5173



---

## Testing

```bash
# Run automated backend test suite (39 tests)
cd backend
pytest tests/ -v

# Run frontend build check
cd frontend
npm run build
```
