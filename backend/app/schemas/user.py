from pydantic import BaseModel, ConfigDict, EmailStr
from typing import Optional
from datetime import datetime
from app.models.user import UserRole

class UserCreate(BaseModel):
    email: EmailStr
    full_name: str
    password: str

class UserAdminCreate(BaseModel):
    email: EmailStr
    full_name: str
    password: str
    role: UserRole = UserRole.employee
    department_id: Optional[int] = None
    is_active: bool = True

class UserUpdate(BaseModel):
    full_name: Optional[str] = None
    department_id: Optional[int] = None

class UserRoleUpdate(BaseModel):
    role: UserRole

class UserActivate(BaseModel):
    is_active: bool

class UserOut(BaseModel):
    id: int
    email: str
    full_name: str
    role: UserRole
    department_id: Optional[int]
    is_active: bool
    is_verified: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
