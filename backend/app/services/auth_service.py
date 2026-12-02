
from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.oauth_account import OAuthAccount
from app.models.user import User
from app.models.user_preference import UserPreference
from app.schemas.auth import UserRegister
from app.core.security import hash_password, verify_password


MAX_LOGIN_ATTEMPTS = 5
LOGIN_LOCKOUT_MINUTES = 20


class AccountLockedError(Exception):
    """Raised when an account is temporarily locked."""


def register_user(
    db: Session,
    user_data: UserRegister,
) -> User:
    email = user_data.email.lower().strip()

    existing_user = db.scalar(
        select(User).where(User.email == email)
    )

    if existing_user:
        raise ValueError("An account with this email already exists")

    new_user = User(
        email=email,
        password_hash=hash_password(user_data.password),
        display_name=user_data.display_name.strip(),
    )

    db.add(new_user)
    db.flush()

    preferences = UserPreference(user_id=new_user.id)
    db.add(preferences)

    db.commit()
    db.refresh(new_user)

    return new_user


def authenticate_user(
    db: Session,
    email: str,
    password: str,
) -> User | None:

    # Lock the user row to safely process simultaneous login attempts.
    user = db.scalar(
        select(User)
        .where(User.email == email.lower().strip())
        .with_for_update()
    )

    if not user:
        return None

    if not user.is_active or not user.password_hash:
        return None

    now = datetime.now(timezone.utc)

    # Check whether the account is currently locked.
    if user.locked_until is not None:

        if user.locked_until > now:
            db.commit()
            raise AccountLockedError()

        # The previous lockout has expired.
        user.failed_login_attempts = 0
        user.locked_until = None

    # Verify the submitted password.
    if not verify_password(password, user.password_hash):

        user.failed_login_attempts += 1

        # Lock the account after the fifth consecutive failure.
        if user.failed_login_attempts >= MAX_LOGIN_ATTEMPTS:
            user.locked_until = now + timedelta(
                minutes=LOGIN_LOCKOUT_MINUTES
            )

            db.commit()
            raise AccountLockedError()

        db.commit()
        return None

    # Successful authentication resets the failure counter.
    user.failed_login_attempts = 0
    user.locked_until = None

    return user


def get_or_create_google_user(
    db: Session,
    provider_user_id: str,
    email: str,
    email_verified: bool,
    display_name: str | None = None,
) -> User:
    if not provider_user_id:
        raise ValueError("Google account ID is missing.")

    if not email or not email_verified:
        raise ValueError("A verified Google email address is required.")

    email = email.lower().strip()

    oauth_account = db.scalar(
        select(OAuthAccount).where(
            OAuthAccount.provider == "google",
            OAuthAccount.provider_user_id == provider_user_id,
        )
    )

    if oauth_account:
        user = db.get(User, oauth_account.user_id)

        if not user or not user.is_active:
            raise ValueError("This account is inactive.")

        return user

    existing_user = db.scalar(
        select(User).where(User.email == email)
    )

    if existing_user:
        raise ValueError(
            "An account with this email already exists. "
            "Please log in using your existing method."
        )

    new_user = User(
        email=email,
        password_hash=None,
        display_name=(
            display_name.strip()
            if display_name and display_name.strip()
            else email.split("@")[0]
        ),
    )

    db.add(new_user)
    db.flush()

    db.add(UserPreference(user_id=new_user.id))

    db.add(
        OAuthAccount(
            user_id=new_user.id,
            provider="google",
            provider_user_id=provider_user_id,
        )
    )

    db.commit()
    db.refresh(new_user)

    return new_user
