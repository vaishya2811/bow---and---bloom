
from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    APP_NAME: str = "Bow & Bloom API"
    DEBUG: bool = False
    DATABASE_URL: str
    TEST_DATABASE_URL: str | None = None

    SECRET_KEY: str
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7
    COOKIE_SECURE: bool = False

    SESSION_SECRET_KEY: str


    GOOGLE_CLIENT_ID: str
    GOOGLE_CLIENT_SECRET: str
    SWAGGER_USERS_JSON: str = "{}"

    MICROSOFT_CLIENT_ID: str
    MICROSOFT_CLIENT_SECRET: str
    MICROSOFT_TENANT: str = "common"

    TWITTER_CLIENT_ID: str
    TWITTER_CLIENT_SECRET: str

    GOOGLE_REDIRECT_URI: str = (
        "http://127.0.0.1:8000/api/v1/auth/google/callback"
    )
    MICROSOFT_REDIRECT_URI: str = (
        "http://127.0.0.1:8000/api/v1/auth/microsoft/callback"
    )
    TWITTER_REDIRECT_URI: str = (
        "http://127.0.0.1:8000/api/v1/auth/twitter/callback"
    )

    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-3.7-flash"

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )


@lru_cache
def get_settings() -> Settings:
    return Settings()
