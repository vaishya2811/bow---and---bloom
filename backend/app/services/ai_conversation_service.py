from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.models.ai_conversation import AIConversation, AIMessage
from app.models.user import User
from app.schemas.ai import AIConversationCreate, AIConversationUpdate


def create_conversation(
    db: Session,
    current_user: User,
    conversation_data: AIConversationCreate,
) -> AIConversation:

    conversation = AIConversation(
        user_id=current_user.id,
        title=conversation_data.title,
    )

    db.add(conversation)
    db.commit()
    db.refresh(conversation)

    return conversation


def get_user_conversations(
    db: Session,
    current_user: User,
) -> list[AIConversation]:

    query = (
        select(AIConversation)
        .where(AIConversation.user_id == current_user.id)
        .order_by(AIConversation.updated_at.desc())
    )

    return list(db.scalars(query).all())


def get_conversation(
    db: Session,
    current_user: User,
    conversation_id: int,
) -> AIConversation | None:

    query = (
        select(AIConversation)
        .options(selectinload(AIConversation.messages))
        .where(
            AIConversation.id == conversation_id,
            AIConversation.user_id == current_user.id,
        )
    )

    return db.scalar(query)


def rename_conversation(
    db: Session,
    current_user: User,
    conversation_id: int,
    conversation_data: AIConversationUpdate,
) -> AIConversation | None:

    conversation = db.scalar(
        select(AIConversation).where(
            AIConversation.id == conversation_id,
            AIConversation.user_id == current_user.id,
        )
    )

    if conversation is None:
        return None

    conversation.title = conversation_data.title

    db.commit()
    db.refresh(conversation)

    return conversation


def delete_conversation(
    db: Session,
    current_user: User,
    conversation_id: int,
) -> bool:

    conversation = db.scalar(
        select(AIConversation).where(
            AIConversation.id == conversation_id,
            AIConversation.user_id == current_user.id,
        )
    )

    if conversation is None:
        return False

    db.delete(conversation)
    db.commit()

    return True


def save_message(
    db: Session,
    conversation: AIConversation,
    role: str,
    content: str,
) -> AIMessage:

    message = AIMessage(
        conversation_id=conversation.id,
        role=role,
        content=content,
    )

    db.add(message)

    # Update the conversation's activity timestamp.
    conversation.updated_at = func.now()

    db.commit()
    db.refresh(message)
    db.refresh(conversation)

    return message
