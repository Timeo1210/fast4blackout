# from app.container import Container
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, Depends
from fastapi.responses import JSONResponse
from fastapi.middleware import Middleware
from fastapi.middleware.cors import CORSMiddleware
from app.core.exceptions import CustomException

from app.api import router
from app.config.logging_config import setup_logging
from app.core.services.worker import start_worker, stop_worker

# Setup logging
logger = setup_logging()


@asynccontextmanager
async def lifespan(app_: FastAPI):
    start_worker()
    yield
    await stop_worker()

def init_routers(app_: FastAPI) -> None:
    app_.include_router(router)

def init_listeners(app_: FastAPI) -> None:
    @app_.exception_handler(CustomException)
    async def custom_exception_handler(request: Request, exc: CustomException) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content={"message": exc.message},
        )
    
def on_auth_error(request: Request, exc: Exception):
    status_code = 401
    error_code = None
    message = str(exc)
    if isinstance(exc, CustomException):
        status_code = int(exc.code)
        error_code = exc.error_code
        message = exc.message

    return JSONResponse(
        status_code=status_code,
        content={"error": message, "error_code": error_code},
    )

def make_middleware() -> list[Middleware]:
    middleware = [
        Middleware(
            CORSMiddleware,
            allow_origins=["*"],
            allow_credentials=True,
            allow_methods=["*"],
            allow_headers=["*"],
        ),
        # Middleware(
        #     AuthentificationMiddleware,
        #     backend=SupabaseBackend(),
        #     on_error=on_auth_error,
        # ),
        # Middleware(SQLAlchemyMiddleware),
        # Middleware(ResponseLoggerMiddleware),
    ]
    return middleware

def create_app() -> FastAPI:
    app_ = FastAPI(
        title="Fast4Blackout Backend",
        description="This is the backend API for Fast4Blackout.",
        version="1.0.0",
        # docs_url=None if config.ENV == "production" else "/docs",
        # redoc_url=None if config.ENV == "production" else "/redoc",
        middleware=make_middleware(),
        lifespan=lifespan,
    )
    init_routers(app_=app_)
    init_listeners(app_=app_)
    return app_

    # init_routers(app_)


app = create_app()
logger.info("Fast4Blackout app created successfully.")