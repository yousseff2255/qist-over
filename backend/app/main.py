"""
Qest Awfar FastAPI Application

Main application module that wires together all components:
- FastAPI application configuration
- Router inclusion
- Startup/shutdown events
- Configuration validation

Follows clean architecture with separation of concerns:
- Routes: HTTP endpoint handling
- Schemas: Pydantic models for validation
- Services: Business logic
- DB: Database operations
- Core: Configuration and security
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

# Import routes
from app.api.routes.health import router as health_router
from app.api.routes.auth import router as auth_router
from app.api.routes.listings import router as listings_router
from app.api.routes.inquiries import router as inquiries_router
from app.api.routes.admin import router as admin_router
from app.api.routes.images import router as images_router
from app.api.routes.payments import router as payments_router

# Import configuration
from app.core.config import settings, check_configuration


def create_app() -> FastAPI:
    """
    Create and configure the FastAPI application.
    
    Returns configured FastAPI application instance.
    """
    app = FastAPI(
        title="Qest Awfar API",
        description="Egyptian car installment-transfer marketplace backend",
        version="1.0.0",
        docs_url="/docs",
        redoc_url="/redoc",
    )
    
    # CORS middleware - configure based on environment
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    
    # Include routers
    app.include_router(health_router, prefix="/api/v1", tags=["health"])
    app.include_router(auth_router, prefix="/api/v1")
    
    # Add root endpoint
    @app.get("/", include_in_schema=False)
    def root():
        return {"message": "Qest Awfar API v1", "docs": "/docs"}
    
    # Include listings routes
    app.include_router(listings_router, prefix="/api/v1", tags=["listings"])
    
    # Include inquiries routes
    app.include_router(inquiries_router, prefix="/api/v1", tags=["inquiries"])
    
    # Include admin routes
    app.include_router(admin_router, prefix="/api/v1")
    
    # Include image routes (Phase 5)
    app.include_router(images_router, prefix="/api/v1", tags=["images"])

    # Include payment routes (Manual InstaPay)
    app.include_router(payments_router, prefix="/api/v1", tags=["payments"])
    
    # Add startup event
    @app.on_event("startup")
    async def startup_event():
        config_status = check_configuration()
        print(f"Configuration status: {config_status}")
        print("Qest Awfar backend starting up...")
    
    # Add shutdown event
    @app.on_event("shutdown")
    async def shutdown_event():
        print("Qest Awfar backend shutting down...")
    
    return app


# Create app instance for direct running
app = create_app()


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
