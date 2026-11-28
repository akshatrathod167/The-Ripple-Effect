#!/bin/bash
set -e
echo "Creating PostgreSQL user and database..."
psql postgres -c "CREATE USER rippleops WITH PASSWORD 'rippleops';" 2>/dev/null || echo "User already exists"
psql postgres -c "CREATE DATABASE rippleops_db OWNER rippleops;" 2>/dev/null || echo "Database already exists"
echo "Done. Running Alembic migrations..."
cd "$(dirname "$0")/.."
alembic upgrade head
echo "Database ready!"
