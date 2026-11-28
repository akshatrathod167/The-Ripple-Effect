from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from app.database import get_db
from app.dependencies import get_current_user, require_manager
from app.models.project import Project, project_departments, project_leaders
from app.models.department import Department
from app.models.user import User, UserRole
from app.schemas.project import ProjectCreate, ProjectUpdate, ProjectOut
from app.services.audit_service import log_action

router = APIRouter(prefix="/api/projects", tags=["Projects"])

def _sync_m2m(db, table, pk_col, fk_col, project_id, ids):
    db.execute(table.delete().where(pk_col == project_id))
    for fk_id in ids:
        db.execute(table.insert().values(**{pk_col.key: project_id, fk_col.key: fk_id}))

@router.post("/", response_model=ProjectOut, status_code=201)
def create_project(body: ProjectCreate, db: Session = Depends(get_db), manager: User = Depends(require_manager)):
    p = Project(title=body.title, description=body.description,
                manager_id=manager.id, start_date=body.start_date, end_date=body.end_date)
    db.add(p)
    db.flush()
    # Departments
    if body.department_ids:
        depts = db.query(Department).filter(Department.id.in_(body.department_ids)).all()
        p.departments = depts
    # Leaders
    if body.leader_ids:
        leaders = db.query(User).filter(User.id.in_(body.leader_ids), User.role == UserRole.team_leader).all()
        p.assigned_leaders = leaders
    db.commit()
    db.refresh(p)
    log_action(db, actor_id=manager.id, action="create_project", entity_type="Project", entity_id=p.id)
    db.commit()
    return p

@router.get("/", response_model=List[ProjectOut])
def list_projects(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    if user.role == UserRole.manager:
        return db.query(Project).all()
    # Team leaders and employees see projects through their work assignments / tasks
    return db.query(Project).all()  # simplify; scope further as needed

@router.get("/{project_id}", response_model=ProjectOut)
def get_project(project_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    p = db.query(Project).filter(Project.id == project_id).first()
    if not p:
        raise HTTPException(404, "Project not found")
    return p

@router.patch("/{project_id}", response_model=ProjectOut)
def update_project(project_id: int, body: ProjectUpdate, db: Session = Depends(get_db), manager: User = Depends(require_manager)):
    p = db.query(Project).filter(Project.id == project_id).first()
    if not p:
        raise HTTPException(404, "Project not found")
    update_data = body.model_dump(exclude_none=True)
    dept_ids = update_data.pop("department_ids", None)
    leader_ids = update_data.pop("leader_ids", None)
    for k, v in update_data.items():
        setattr(p, k, v)
    if dept_ids is not None:
        p.departments = db.query(Department).filter(Department.id.in_(dept_ids)).all()
    if leader_ids is not None:
        p.assigned_leaders = db.query(User).filter(User.id.in_(leader_ids), User.role == UserRole.team_leader).all()
    db.commit()
    db.refresh(p)
    return p

@router.delete("/{project_id}", status_code=204)
def delete_project(project_id: int, db: Session = Depends(get_db), manager: User = Depends(require_manager)):
    p = db.query(Project).filter(Project.id == project_id).first()
    if not p:
        raise HTTPException(404, "Project not found")
    db.delete(p)
    db.commit()
