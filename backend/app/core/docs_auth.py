
import json
import secrets

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBasic, HTTPBasicCredentials
from pwdlib import PasswordHash

from app.core.config import get_settings


security = HTTPBasic(auto_error=False)
password_hasher = PasswordHash.recommended()


def verify_docs_access(
    credentials: HTTPBasicCredentials | None = Depends(security),
) -> str:
    unauthorized = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid Swagger credentials",
        headers={"WWW-Authenticate": "Basic"},
    )

    if credentials is None:
        raise unauthorized

    settings = get_settings()

    try:
        authorised_users = json.loads(settings.SWAGGER_USERS_JSON)
    except (json.JSONDecodeError, TypeError):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Swagger authentication is not configured correctly",
        )

    if not isinstance(authorised_users, dict) or not authorised_users:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="No Swagger users are configured",
        )

    stored_hash = None

    for username, password_hash in authorised_users.items():
        if (
            isinstance(username, str)
            and isinstance(password_hash, str)
            and secrets.compare_digest(username, credentials.username)
        ):
            stored_hash = password_hash
            break

    if stored_hash is None:
        raise unauthorized

    try:
        password_is_valid = password_hasher.verify(
            credentials.password,
            stored_hash,
        )
    except Exception:
        raise unauthorized

    if not password_is_valid:
        raise unauthorized

    return credentials.username
