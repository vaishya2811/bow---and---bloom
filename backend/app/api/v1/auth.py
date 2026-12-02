
from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Request,
    Response,
    status,
)
from fastapi.responses import RedirectResponse
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user
from app.core.config import get_settings
from app.core.oauth import oauth
from app.core.security import (
    create_access_token,
    create_refresh_token,
)
from app.db.session import get_db
from app.models.user import User
from app.schemas.auth import (
    UserRegister,
    UserLogin,
    UserResponse,
    TokenResponse,
)
from app.services.auth_service import (
    register_user,
    authenticate_user,
    get_or_create_google_user,
    AccountLockedError,
)
from app.services.refresh_session_service import (
    create_refresh_session,
    get_active_refresh_session,
    revoke_refresh_session,
)


router = APIRouter(prefix="/auth", tags=["Authentication"])


def validate_request_origin(request: Request):
    allowed_origins = {
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    }

    origin = request.headers.get("origin")

    if origin not in allowed_origins:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Invalid request origin",
        )


# --------------------------------------------------
# GOOGLE OAUTH
# --------------------------------------------------

@router.get("/google/login")
async def google_login(request: Request):
    settings = get_settings()

    return await oauth.google.authorize_redirect(
    request,
    settings.GOOGLE_REDIRECT_URI,
    prompt="select_account"
)

@router.get("/google/callback")
async def google_callback(
    request: Request,
    db: Session = Depends(get_db),
):
    try:
        # Exchange Google's authorization code for tokens.
        token = await oauth.google.authorize_access_token(request)

        # Authlib validates the OIDC ID token and provides user claims.
        userinfo = token.get("userinfo")

        if not userinfo:
            raise ValueError("Google user information is unavailable.")

        user = get_or_create_google_user(
            db=db,
            provider_user_id=userinfo.get("sub"),
            email=userinfo.get("email"),
            email_verified=userinfo.get("email_verified") is True,
            display_name=userinfo.get("name"),
        )

    except Exception:
        db.rollback()

        return RedirectResponse(
            url="http://127.0.0.1:5173/?oauth_error=google_signin_failed",
            status_code=303,
        )

    # Create the same refresh session used by password login.
    settings = get_settings()
    refresh_token = create_refresh_token()

    create_refresh_session(
        db,
        user.id,
        refresh_token,
    )
    db.commit()

    # Redirect to React with the refresh token in an HttpOnly cookie.
    response = RedirectResponse(
        url="http://127.0.0.1:5173/",
        status_code=303,
    )

    response.set_cookie(
        key="refresh_token",
        value=refresh_token,
        httponly=True,
        secure=settings.COOKIE_SECURE,
        samesite="lax",
        max_age=settings.REFRESH_TOKEN_EXPIRE_DAYS * 24 * 60 * 60,
        path="/api/v1/auth",
    )

    return response


# --------------------------------------------------
# EMAIL AND PASSWORD REGISTRATION
# --------------------------------------------------

@router.post(
    "/register",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED,
)
def register(
    user_data: UserRegister,
    db: Session = Depends(get_db),
):
    try:
        return register_user(db, user_data)

    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(error),
        )


# --------------------------------------------------
# EMAIL AND PASSWORD LOGIN
# --------------------------------------------------

@router.post("/login", response_model=TokenResponse)
def login(
    login_data: UserLogin,
    response: Response,
    db: Session = Depends(get_db),
):
    try:
        user = authenticate_user(
            db,
            login_data.email,
            login_data.password,
        )

    except AccountLockedError:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many failed login attempts. Try again after 20 minutes.",
            headers={"Retry-After": "1200"},
        )

    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
        )

    settings = get_settings()

    access_token = create_access_token(user.id)
    refresh_token = create_refresh_token()

    create_refresh_session(
        db,
        user.id,
        refresh_token,
    )

    db.commit()

    response.set_cookie(
        key="refresh_token",
        value=refresh_token,
        httponly=True,
        secure=settings.COOKIE_SECURE,
        samesite="lax",
        max_age=settings.REFRESH_TOKEN_EXPIRE_DAYS * 24 * 60 * 60,
        path="/api/v1/auth",
    )

    return {
        "access_token": access_token,
        "token_type": "bearer",
    }

# --------------------------------------------------
# REFRESH ACCESS TOKEN
# --------------------------------------------------

@router.post("/refresh", response_model=TokenResponse)
def refresh_access_token(
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
):
    validate_request_origin(request)

    refresh_token = request.cookies.get("refresh_token")

    if not refresh_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token is missing",
        )

    refresh_session = get_active_refresh_session(
        db,
        refresh_token,
    )

    if refresh_session is None:
        response.delete_cookie(
            key="refresh_token",
            path="/api/v1/auth",
            httponly=True,
            secure=get_settings().COOKIE_SECURE,
            samesite="lax",
        )

        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired refresh token",
        )

    user = refresh_session.user

    if not user.is_active:
        revoke_refresh_session(refresh_session)
        db.commit()

        response.delete_cookie(
            key="refresh_token",
            path="/api/v1/auth",
            httponly=True,
            secure=get_settings().COOKIE_SECURE,
            samesite="lax",
        )

        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User account is inactive",
        )

    # Revoke the old refresh session.
    revoke_refresh_session(refresh_session)

    # Generate replacement refresh and access tokens.
    new_refresh_token = create_refresh_token()

    create_refresh_session(
        db,
        user.id,
        new_refresh_token,
    )

    new_access_token = create_access_token(user.id)

    db.commit()

    settings = get_settings()

    response.set_cookie(
        key="refresh_token",
        value=new_refresh_token,
        httponly=True,
        secure=settings.COOKIE_SECURE,
        samesite="lax",
        max_age=settings.REFRESH_TOKEN_EXPIRE_DAYS * 24 * 60 * 60,
        path="/api/v1/auth",
    )

    return {
        "access_token": new_access_token,
        "token_type": "bearer",
    }


# --------------------------------------------------
# LOGOUT
# --------------------------------------------------

@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
):
    validate_request_origin(request)

    refresh_token = request.cookies.get("refresh_token")

    if refresh_token:
        refresh_session = get_active_refresh_session(
            db,
            refresh_token,
        )

        if refresh_session is not None:
            revoke_refresh_session(refresh_session)
            db.commit()

    response.delete_cookie(
        key="refresh_token",
        path="/api/v1/auth",
        httponly=True,
        secure=get_settings().COOKIE_SECURE,
        samesite="lax",
    )

    response.status_code = status.HTTP_204_NO_CONTENT
    return response


# --------------------------------------------------
# CURRENT USER PROFILE
# --------------------------------------------------

@router.get("/me", response_model=UserResponse)
def get_my_profile(
    current_user: User = Depends(get_current_user),
):
    return current_user
