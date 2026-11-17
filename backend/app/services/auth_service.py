from app.models.oauth_account import OAuthAccount
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.user import User
from app.models.user_preference import UserPreference
from app.schemas.auth import UserRegister
from app.core.security import hash_password, verify_password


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
    user = db.scalar(
        select(User).where(User.email == email.lower().strip())
    )

    if not user:
        return None

    # OAuth-only accounts cannot use password login.
    if not user.password_hash:
        return None

    if not verify_password(password, user.password_hash):
        return None

    if not user.is_active:
        return None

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

    # 1. Check whether this Google account is already linked.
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

    # 2. Never automatically link accounts using email alone.
    existing_user = db.scalar(
        select(User).where(User.email == email)
    )

    if existing_user:
        raise ValueError(
            "An account with this email already exists. "
            "Please log in using your existing method."
        )

    # 3. Create a new OAuth-only user.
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

    # 4. Create default preferences.
    db.add(UserPreference(user_id=new_user.id))

    # 5. Link the Google identity to this user.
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
