from sqlalchemy.orm import Session
from datetime import datetime, timezone
from app.models.notification import Notification, NotificationType
from typing import Optional, Dict, Any

def create_notification(
    db: Session,
    user_id: int,
    notif_type: NotificationType,
    title: str,
    message: str,
    extra_data: Optional[Dict[str, Any]] = None,
) -> Notification:
    notif = Notification(
        user_id=user_id,
        type=notif_type,
        title=title,
        message=message,
        extra_data=extra_data,
    )
    db.add(notif)
    db.flush()
    return notif
