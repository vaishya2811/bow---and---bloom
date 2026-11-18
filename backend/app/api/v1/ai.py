

import logging

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user
from app.core.config import get_settings
from app.db.session import get_db
from app.models.task import Task
from app.models.user import User
from app.schemas.ai import AIChatRequest, AIChatResponse
from app.services.ai_service import generate_task_assistant_reply


logger = logging.getLogger(__name__)

router = APIRouter(prefix="/ai", tags=["Bloom AI"])


@router.post(
    "/chat",
    response_model=AIChatResponse,
)
def chat_with_bloom(
    chat_data: AIChatRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    settings = get_settings()

    if not settings.GEMINI_API_KEY:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Bloom AI is not configured yet.",
        )

    tasks = list(
        db.scalars(
            select(Task)
            .where(Task.user_id == current_user.id)
            .order_by(Task.created_at.desc())
            .limit(100)
        ).all()
    )

    try:
        reply = generate_task_assistant_reply(
            current_user=current_user,
            tasks=tasks,
            message=chat_data.message.strip(),
        )

        return AIChatResponse(reply=reply)

    except Exception as exc:
        logger.exception("Bloom AI request failed")

        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Bloom AI is temporarily unavailable. Please try again.",
        ) from exc
