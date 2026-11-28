from pydantic import BaseModel, ConfigDict
from typing import Optional, Any, Dict
from datetime import datetime
from app.models.notification import NotificationType

class NotificationOut(BaseModel):
    id: int
    type: NotificationType
    title: str
    message: str
    is_read: bool
    extra_data: Optional[Dict[str, Any]]
    created_at: datetime
    read_at: Optional[datetime]

    model_config = ConfigDict(from_attributes=True)
