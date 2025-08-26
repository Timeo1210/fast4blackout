from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from app.config.env_config import config
from fastapi import Depends, HTTPException, status

bearer = HTTPBearer(auto_error=False)

def require_token(
    credentials: HTTPAuthorizationCredentials = Depends(bearer)
):
    if (
        credentials is None
        or credentials.scheme.lower() != "bearer"
        or credentials.credentials != config.BACKEND_TOKEN
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or missing token",
        )
    

