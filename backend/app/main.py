from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .db.session import engine, Base, SessionLocal
from .db.seed import seed_db
from .api.endpoints import router as api_router

# Scaffolding SQLite Database Tables
Base.metadata.create_all(bind=engine)

# Auto-seed the database if it contains no records
db = SessionLocal()
try:
    from .db.models import Incident
    if db.query(Incident).count() == 0:
        seed_db(db)
finally:
    db.close()

app = FastAPI(
    title="KSP Crime Intelligence & Analytical Platform",
    description="State Crime Records Bureau (SCRB) Crime Intelligence & Analysis Platform",
    version="1.0.0"
)

# Enable CORS for frontend dashboard client
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router, prefix="/api/v1")

@app.get("/")
def read_root():
    return {
        "status": "Online",
        "service": "KSP Crime Intelligence Platform API",
        "docs_url": "/docs"
    }
