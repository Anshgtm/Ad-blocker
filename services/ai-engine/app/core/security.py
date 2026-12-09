import hmac
from fastapi import Header, HTTPException, status
from app.core.config import get_settings


async def verify_internal_secret(
    x_internal_secret: str | None = Header(default=None, alias="X-Internal-Secret"),
) -> None:
    settings = get_settings()
    if not x_internal_secret or not hmac.compare_digest(
        x_internal_secret.encode("utf-8"),
        settings.internal_ai_service_secret.encode("utf-8"),
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Unauthorized internal AI service request",
        )
