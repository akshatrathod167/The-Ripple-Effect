# RippleOps

Enterprise Work Management & Decision-Impact Platform for INNOVEDAM 2026 PS-02.

---

## Architecture Overview

- **Frontend**: Vite + React 18 + TypeScript + Tailwind CSS (Port `5173`)
- **Backend**: Python 3.9+ + FastAPI + PostgreSQL 16 + SQLAlchemy + Alembic (Port `8000`)
- **Impact Analysis Engine**: Deterministic BFS graph analysis engine for directed dependencies (PS-02 challenge)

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
Backend API will be accessible at:
- API: http://localhost:8000
- Swagger Docs: http://localhost:8000/docs
- Health Check: http://localhost:8000/api/health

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

All requests to `/api/*` are automatically forwarded to `http://localhost:8000` via Vite's development proxy and CORS configuration.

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
