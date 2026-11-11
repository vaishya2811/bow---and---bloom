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

    if not verify_password(password, user.password_hash):
        return None

    if not user.is_active:
        return None

    return user
