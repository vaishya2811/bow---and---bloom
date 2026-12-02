
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator


# Chat request and response schemas

class AIChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=2000)
    conversation_id: int | None = Field(default=None, ge=1)


class AIChatResponse(BaseModel):
    reply: str
    conversation_id: int | None = None


# Conversation request schemas

class AIConversationCreate(BaseModel):
    title: str = Field(
        default="New conversation",
        min_length=1,
        max_length=200,
    )

    @field_validator("title")
    @classmethod
    def validate_title(cls, value: str) -> str:
        value = value.strip()

        if not value:
            raise ValueError("Conversation title cannot be blank")

        return value


class AIConversationUpdate(BaseModel):
    title: str = Field(
        min_length=1,
        max_length=200,
    )

    @field_validator("title")
    @classmethod
    def validate_title(cls, value: str) -> str:
        value = value.strip()

        if not value:
            raise ValueError("Conversation title cannot be blank")

        return value


# Conversation response schemas

class AIConversationResponse(BaseModel):
    id: int
    title: str
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class AIMessageResponse(BaseModel):
    id: int
    role: str
    content: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class AIConversationDetailResponse(AIConversationResponse):
    messages: list[AIMessageResponse] = Field(default_factory=list)
