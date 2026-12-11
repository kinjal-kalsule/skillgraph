"""FastAPI application entrypoint for SkillGraph."""

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import router as skillgraph_router
from app.core.config import get_settings
from app.core.database import init_db


@asynccontextmanager
async def lifespan(_: FastAPI):
    """Initialize database tables on startup."""
    init_db()
    yield


settings = get_settings()

app = FastAPI(
    title=settings.app_name,
    description="AI-Powered Career Intelligence & DAG-Based Skill Gap Analysis Platform",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(skillgraph_router)


@app.get("/health", tags=["system"])
def health_check() -> dict[str, str]:
    """Liveness probe for container orchestrators and CI."""
    return {"status": "ok", "service": "skillgraph-api"}
