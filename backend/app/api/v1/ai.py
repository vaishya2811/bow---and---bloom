
import logging

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user
from app.core.config import get_settings
from app.db.session import get_db
from app.models.task import Task
from app.models.user import User
from app.schemas.ai import (
    AIChatRequest,
    AIChatResponse,
    AIConversationCreate,
    AIConversationUpdate,
    AIConversationResponse,
    AIConversationDetailResponse,
)
from app.services.ai_service import generate_task_assistant_reply
from app.services.ai_conversation_service import (
    create_conversation,
    get_user_conversations,
    get_conversation,
    rename_conversation,
    delete_conversation,
    save_message,
)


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

    message = chat_data.message.strip()

    if not message:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Message cannot be empty.",
        )

    # Create or retrieve the conversation.
    if chat_data.conversation_id is None:
        conversation = create_conversation(
            db,
            current_user,
            AIConversationCreate(),
        )
    else:
        conversation = get_conversation(
            db,
            current_user,
            chat_data.conversation_id,
        )

        if conversation is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Conversation not found.",
            )

    # Build context before saving the current message.
    conversation_history = [
        {
            "role": item.role,
            "content": item.content,
        }
        for item in conversation.messages
    ]

    # Save the user's message.
    save_message(
        db,
        conversation,
        "user",
        message,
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
            message=message,
            conversation_history=conversation_history,
        )

        # Save the assistant response only after successful generation.
        save_message(
            db,
            conversation,
            "assistant",
            reply,
        )

        return AIChatResponse(
            reply=reply,
            conversation_id=conversation.id,
        )

    except Exception as exc:
        logger.exception("Bloom AI request failed")

        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Bloom AI is temporarily unavailable. Please try again.",
        ) from exc


# Conversation management endpoints


@router.post(
    "/conversations",
    response_model=AIConversationResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_new_conversation(
    conversation_data: AIConversationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return create_conversation(
        db,
        current_user,
        conversation_data,
    )


@router.get(
    "/conversations",
    response_model=list[AIConversationResponse],
)
def list_conversations(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return get_user_conversations(db, current_user)


@router.get(
    "/conversations/{conversation_id}",
    response_model=AIConversationDetailResponse,
)
def retrieve_conversation(
    conversation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    conversation = get_conversation(
        db,
        current_user,
        conversation_id,
    )

    if conversation is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Conversation not found",
        )

    return conversation


@router.patch(
    "/conversations/{conversation_id}",
    response_model=AIConversationResponse,
)
def edit_conversation(
    conversation_id: int,
    conversation_data: AIConversationUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    conversation = rename_conversation(
        db,
        current_user,
        conversation_id,
        conversation_data,
    )

    if conversation is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Conversation not found",
        )

    return conversation


@router.delete(
    "/conversations/{conversation_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def remove_conversation(
    conversation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    deleted = delete_conversation(
        db,
        current_user,
        conversation_id,
    )

    if not deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Conversation not found",
        )

    return None
