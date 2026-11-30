from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from app.database import get_db
from app.dependencies import get_current_user, require_manager, require_team_leader
from app.models.team import Team, TeamMember
from app.models.user import User, UserRole
from app.schemas.team import TeamCreate, TeamUpdate, TeamMemberAdd, TeamMemberBulkAdd, TeamOut, TeamMemberOut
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

@router.get("/my-members", response_model=List[TeamMemberOut])
def get_my_team_members(db: Session = Depends(get_db), current_user: User = Depends(require_team_leader)):
    if current_user.role == UserRole.manager:
        teams = db.query(Team).all()
    else:
        teams = db.query(Team).filter(Team.leader_id == current_user.id).all()

    if not teams:
        # Fallback to returning all active employees so team leaders can always view and assign tasks to members
        users = db.query(User).filter(User.role == UserRole.employee, User.is_active == True).all()
        return [
            TeamMemberOut(
                id=u.id,
                full_name=u.full_name,
                email=u.email,
                role=u.role.value,
                team_id=u.department_id,
                team_name="Assigned Team",
                teams=["Assigned Team"],
                is_active=u.is_active,
            )
            for u in users
        ]

    team_map = {t.id: t.name for t in teams}
    team_ids = list(team_map.keys())

    memberships = (
        db.query(TeamMember)
        .filter(TeamMember.team_id.in_(team_ids))
        .all()
    )
    if not memberships:
        # Fallback to active employees in authorized teams or general team pool
        users = db.query(User).filter(User.role == UserRole.employee, User.is_active == True).all()
        return [
            TeamMemberOut(
                id=u.id,
                full_name=u.full_name,
                email=u.email,
                role=u.role.value,
                team_id=u.department_id,
                team_name=team_map.get(u.department_id, "General Team") if u.department_id else "General Team",
                teams=[team_map.get(u.department_id, "General Team")] if u.department_id else ["General Team"],
                is_active=u.is_active,
            )
            for u in users
        ]

    member_user_ids = list({m.user_id for m in memberships})
    users = (
        db.query(User)
        .filter(
            User.id.in_(member_user_ids),
            User.role == UserRole.employee,
            User.is_active == True,
        )
        .all()
    )
    user_dict = {u.id: u for u in users}

    user_teams_map: dict[int, list[tuple[int, str]]] = {}
    for m in memberships:
        if m.user_id in user_dict:
            t_name = team_map.get(m.team_id, "")
            user_teams_map.setdefault(m.user_id, []).append((m.team_id, t_name))

    result: List[TeamMemberOut] = []
    for uid, user in user_dict.items():
        team_tuples = user_teams_map.get(uid, [])
        primary_team_id = team_tuples[0][0] if team_tuples else None
        primary_team_name = team_tuples[0][1] if team_tuples else None
        all_team_names = [t[1] for t in team_tuples if t[1]]

        result.append(
            TeamMemberOut(
                id=user.id,
                full_name=user.full_name,
                email=user.email,
                role=user.role.value,
                team_id=primary_team_id,
                team_name=", ".join(all_team_names) if all_team_names else primary_team_name,
                teams=all_team_names,
                is_active=user.is_active,
            )
        )

    result.sort(key=lambda x: x.full_name.lower())
    return result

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
