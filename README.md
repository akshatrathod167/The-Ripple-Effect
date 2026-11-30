# RippleOps

Enterprise Work Management & Decision-Impact Platform for INNOVEDAM 2026 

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
