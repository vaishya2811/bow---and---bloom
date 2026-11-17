
from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import hash_refresh_token
from app.models.refresh_session import RefreshSession


def create_refresh_session(
    db: Session,
    user_id: int,
    raw_token: str,
) -> RefreshSession:
    settings = get_settings()

    expires_at = datetime.now(timezone.utc) + timedelta(
        days=settings.REFRESH_TOKEN_EXPIRE_DAYS
    )

    session = RefreshSession(
        user_id=user_id,
        token_hash=hash_refresh_token(raw_token),
        expires_at=expires_at,
    )

    db.add(session)

    return session


def get_active_refresh_session(
    db: Session,
    raw_token: str,
) -> RefreshSession | None:
    token_hash = hash_refresh_token(raw_token)

    session = db.scalar(
        select(RefreshSession)
        .where(RefreshSession.token_hash == token_hash)
        .with_for_update()
    )

    if session is None:
        return None

    if session.revoked_at is not None:
        return None

    now = datetime.now(timezone.utc)

    if session.expires_at <= now:
        return None

    return session


def revoke_refresh_session(
    session: RefreshSession,
) -> None:
    session.revoked_at = datetime.now(timezone.utc)
