from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from app.database import get_db
from app.dependencies import get_current_user, require_manager
from app.models.user import User, UserRole
from app.schemas.user import UserOut, UserUpdate, UserRoleUpdate, UserActivate
from app.services.audit_service import log_action

router = APIRouter(prefix="/api/users", tags=["Users"])

@router.get("/me", response_model=UserOut)
def get_me(current_user: User = Depends(get_current_user)):
    return current_user

@router.patch("/me", response_model=UserOut)
def update_me(update: UserUpdate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    if update.full_name:
        current_user.full_name = update.full_name
    if update.department_id is not None:
        current_user.department_id = update.department_id
    db.commit()
    db.refresh(current_user)
    return current_user

@router.get("/", response_model=List[UserOut])
def list_users(db: Session = Depends(get_db), current_user: User = Depends(require_manager)):
    return db.query(User).all()

@router.get("/{user_id}", response_model=UserOut)
def get_user(user_id: int, db: Session = Depends(get_db), current_user: User = Depends(require_manager)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(404, "User not found")
    return user

@router.patch("/{user_id}/role", response_model=UserOut)
def update_role(user_id: int, body: UserRoleUpdate, db: Session = Depends(get_db), manager: User = Depends(require_manager)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(404, "User not found")
    old_role = user.role
    user.role = body.role
    db.commit()
    log_action(db, actor_id=manager.id, action="update_role", entity_type="User", entity_id=user_id,
               changes={"old_role": old_role.value, "new_role": body.role.value})
    db.commit()
    db.refresh(user)
    return user

@router.patch("/{user_id}/activate", response_model=UserOut)
def set_active(user_id: int, body: UserActivate, db: Session = Depends(get_db), manager: User = Depends(require_manager)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(404, "User not found")
    user.is_active = body.is_active
    db.commit()
    log_action(db, actor_id=manager.id, action="set_active", entity_type="User", entity_id=user_id,
               changes={"is_active": body.is_active})
    db.commit()
    db.refresh(user)
    return user
