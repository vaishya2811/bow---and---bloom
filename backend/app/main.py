
from starlette.middleware.sessions import SessionMiddleware
from fastapi.middleware.cors import CORSMiddleware
from fastapi import FastAPI, Depends, HTTPException

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.docs_auth import verify_docs_access
from app.db.session import get_db
from app.api.v1.tasks import router as tasks_router
from app.api.v1.auth import router as auth_router
from app.api.v1.ai import router as ai_router

settings = get_settings()

app = FastAPI(
    title=settings.APP_NAME,
    description="A personalised multi-user task management application.",
    version="1.0.0",
    debug=settings.DEBUG,
    docs_url=None,
    redoc_url=None,
    openapi_url=None,
)

app.add_middleware(
    SessionMiddleware,
    secret_key=settings.SESSION_SECRET_KEY,
    session_cookie="oauth_session",
    max_age=600,
    same_site="lax",
    https_only=settings.COOKIE_SECURE,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "https://bow-and-bloom-frontend.onrender.com",
],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router, prefix="/api/v1")
app.include_router(tasks_router, prefix="/api/v1")
app.include_router(ai_router, prefix="/api/v1")


@app.get(
    "/docs",
    include_in_schema=False,
    dependencies=[Depends(verify_docs_access)],
)
def swagger_documentation():
    from fastapi.openapi.docs import get_swagger_ui_html

    return get_swagger_ui_html(
        openapi_url="/openapi.json",
        title=f"{app.title} - Swagger UI",
    )


@app.get(
    "/redoc",
    include_in_schema=False,
    dependencies=[Depends(verify_docs_access)],
)
def redoc_documentation():
    from fastapi.openapi.docs import get_redoc_html

    return get_redoc_html(
        openapi_url="/openapi.json",
        title=f"{app.title} - ReDoc",
    )


@app.get(
    "/openapi.json",
    include_in_schema=False,
    dependencies=[Depends(verify_docs_access)],
)
def openapi_schema():
    return app.openapi()


@app.get("/", tags=["Root"])
def root():
    return {
        "message": "Welcome to Bow & Bloom API!",
        "status": "running",
    }


@app.get("/health", tags=["Health"])
def health():
    return {"status": "healthy"}


@app.get("/health/db", tags=["Health"])
def database_health(db: Session = Depends(get_db)):
    try:
        db.execute(text("SELECT 1"))

        return {
            "status": "healthy",
            "database": "connected",
        }

    except Exception:
        raise HTTPException(
            status_code=503,
            detail="Database connection unavailable",
        )
