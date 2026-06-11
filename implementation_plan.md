# Crime Intelligence & Analytical Platform

Based on the provided PRD and TRD, this project will be a three-tier modern web application designed for the Karnataka State Police (KSP). It consists of a React/Vite frontend, a FastAPI backend, and a PostgreSQL/PostGIS + NetworkX/ML data tier, orchestrated via Docker.

## User Review Required

> [!IMPORTANT]
> Since this is a massive platform, I propose we start by building a functional prototype (Hackathon MVP) that implements the core infrastructure, API routes, and a responsive frontend dashboard.
> Please review the architecture and directory structure below. Do you want me to initialize the complete scaffolding now, or focus on a specific component (e.g., just the frontend dashboard or just the FastAPI backend first)?

## Proposed Changes

We will create the following structure in `c:/Users/raviv/Downloads/ksp/CrimeIntelligencePlatform`:

### Overall Project Structure
#### [NEW] `docker-compose.yml`
To orchestrate the PostgreSQL database, FastAPI backend, and React frontend.

---

### Backend (FastAPI, Python 3.11+)

The backend will serve the REST API, interact with the PostgreSQL database using PostGIS, and mock the AI/ML pipeline for the MVP.

#### [NEW] `backend/requirements.txt`
Dependencies: `fastapi`, `uvicorn`, `pydantic`, `sqlalchemy`, `geoalchemy2`, `psycopg2-binary`, `networkx`, `scikit-learn`, `xgboost`, `sentence-transformers`.
#### [NEW] `backend/main.py`
FastAPI application entry point.
#### [NEW] `backend/api/routes.py`
Endpoints for `/api/v1/analytics/hotspots`, `/api/v1/network/suspect/{id}`, and `/api/v1/predict/risk-grid`.
#### [NEW] `backend/models/schema.py`
SQLAlchemy models for Incidents, Entities, and Associations.
#### [NEW] `backend/services/ml_engine.py`
Stubs/implementations for Spatiotemporal KDE, Jaccard similarity, and XGBoost Risk Engine.
#### [NEW] `backend/Dockerfile`
Containerization for the backend.

---

### Frontend (React v18+, Vite, Tailwind CSS)

The presentation layer will be a single-page application focused on the District Police Commander and SCRB Data Analyst personas.

#### [NEW] `frontend/package.json`
Dependencies: `react`, `react-dom`, `tailwindcss`, `leaflet` (or mapbox-gl), `recharts`/`echarts`, `vis-network`.
#### [NEW] `frontend/src/App.jsx`
Main layout including a sidebar for navigation and the main dashboard view.
#### [NEW] `frontend/src/components/MapDashboard.jsx`
Leaflet map component for Spatiotemporal Hotspot Layering.
#### [NEW] `frontend/src/components/NetworkGraph.jsx`
Interactive Relationship Mapping component using vis-network.
#### [NEW] `frontend/src/components/RiskAlerts.jsx`
Emerging Trend Pulsing Alerts widget.
#### [NEW] `frontend/Dockerfile`
Containerization for the frontend.

## Verification Plan

### Automated Tests
- Run `pytest` on backend API routes to ensure successful status codes and schema validation.
- Lint frontend code with `eslint`.

### Manual Verification
- Start the application using `docker-compose up`.
- Navigate to the frontend UI to verify the Map and Network Graph render correctly.
- Test backend endpoints via the auto-generated Swagger UI (`/docs`).
