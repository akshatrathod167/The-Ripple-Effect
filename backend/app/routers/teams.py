from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from app.database import get_db
from app.dependencies import get_current_user, require_manager, require_team_leader
from app.models.team import Team, TeamMember
from app.models.user import User, UserRole
from app.schemas.team import TeamCreate, TeamUpdate, TeamMemberAdd, TeamMemberBulkAdd, TeamOut
from app.services.notification_service import create_notification
from app.models.notification import NotificationType

router = APIRouter(prefix="/api/teams", tags=["Teams"])

@router.post("/", response_model=TeamOut, status_code=201)
def create_team(body: TeamCreate, db: Session = Depends(get_db), manager: User = Depends(require_manager)):
    team = Team(name=body.name, department_id=body.department_id,
                leader_id=body.leader_id, description=body.description)
    db.add(team)
    db.commit()
    db.refresh(team)
    return team

@router.get("/", response_model=List[TeamOut])
def list_teams(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    if user.role == UserRole.manager:
        return db.query(Team).all()
    elif user.role == UserRole.team_leader:
        return db.query(Team).filter(Team.leader_id == user.id).all()
    else:
        member_rows = db.query(TeamMember).filter(TeamMember.user_id == user.id).all()
        team_ids = [m.team_id for m in member_rows]
        return db.query(Team).filter(Team.id.in_(team_ids)).all()

@router.get("/{team_id}", response_model=TeamOut)
def get_team(team_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    team = db.query(Team).filter(Team.id == team_id).first()
    if not team:
        raise HTTPException(404, "Team not found")
    return team

@router.patch("/{team_id}", response_model=TeamOut)
def update_team(team_id: int, body: TeamUpdate, db: Session = Depends(get_db), manager: User = Depends(require_manager)):
    team = db.query(Team).filter(Team.id == team_id).first()
    if not team:
        raise HTTPException(404, "Team not found")
    for k, v in body.model_dump(exclude_none=True).items():
        setattr(team, k, v)
    db.commit()
    db.refresh(team)
    return team

@router.post("/{team_id}/members", status_code=201)
def add_member(team_id: int, body: TeamMemberBulkAdd, db: Session = Depends(get_db), manager: User = Depends(require_manager)):
    team = db.query(Team).filter(Team.id == team_id).first()
    if not team:
        raise HTTPException(404, "Team not found")
    added = []
    for uid in body.user_ids:
        exists = db.query(TeamMember).filter(TeamMember.team_id == team_id, TeamMember.user_id == uid).first()
        if not exists:
            db.add(TeamMember(team_id=team_id, user_id=uid))
            added.append(uid)
    db.commit()
    return {"added": added}

@router.delete("/{team_id}/members/{user_id}", status_code=204)
def remove_member(team_id: int, user_id: int, db: Session = Depends(get_db), manager: User = Depends(require_manager)):
    member = db.query(TeamMember).filter(TeamMember.team_id == team_id, TeamMember.user_id == user_id).first()
    if not member:
        raise HTTPException(404, "Member not found")
    db.delete(member)
    db.commit()
