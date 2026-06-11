import json
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import Optional, List, Dict, Any
from pydantic import BaseModel
from datetime import datetime
from ..db.session import get_db
from ..db.models import Entity, Incident, AuditLog, Association
from ..services.analytics import calculate_hotspots, get_emerging_alerts
from ..services.network import generate_suspect_network
from ..services.predictive import predict_risk_grid, cluster_modus_operandi

router = APIRouter()

# Pydantic Schemas
class RiskGridRequest(BaseModel):
    north: Optional[float] = None
    south: Optional[float] = None
    east: Optional[float] = None
    west: Optional[float] = None

class AuditLogCreate(BaseModel):
    query_string: str
    action_taken: str
    user_id: str

@router.get("/analytics/hotspots")
def get_hotspots(
    crime_type: Optional[str] = Query("All", description="Filter by crime category"),
    start_date: Optional[str] = Query(None, description="Start ISO date"),
    end_date: Optional[str] = Query(None, description="End ISO date"),
    db: Session = Depends(get_db)
):
    try:
        s_date = datetime.fromisoformat(start_date) if start_date else None
        e_date = datetime.fromisoformat(end_date) if end_date else None
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid date format. Use ISO format (YYYY-MM-DD).")
    
    # Audit logging
    log_entry = AuditLog(
        query_string=f"crime_type={crime_type}, start_date={start_date}, end_date={end_date}",
        action_taken="query_hotspots",
        user_id="analyst_web_client"
    )
    db.add(log_entry)
    db.commit()

    return calculate_hotspots(db, crime_type, s_date, e_date)

@router.get("/analytics/alerts")
def get_alerts(db: Session = Depends(get_db)):
    return get_emerging_alerts(db)

@router.get("/analytics/mo-clusters")
def get_mo_clusters(db: Session = Depends(get_db)):
    return cluster_modus_operandi(db)

@router.get("/network/suspect/{suspect_id}")
def get_suspect_network(suspect_id: str, db: Session = Depends(get_db)):
    # Verify suspect exists
    suspect = db.query(Entity).filter(Entity.id == suspect_id).first()
    if not suspect:
        raise HTTPException(status_code=404, detail="Suspect not found")
        
    # Audit logging
    log_entry = AuditLog(
        query_string=f"suspect_id={suspect_id}",
        action_taken="query_suspect_network",
        user_id="analyst_web_client"
    )
    db.add(log_entry)
    db.commit()
    
    return generate_suspect_network(db, suspect_id)

@router.get("/network/full")
def get_full_network(db: Session = Depends(get_db)):
    return generate_suspect_network(db, None)

@router.post("/predict/risk-grid")
def get_predictive_grid(boundary: RiskGridRequest, db: Session = Depends(get_db)):
    # Audit logging
    log_entry = AuditLog(
        query_string=f"grid_boundary={boundary.model_dump_json()}",
        action_taken="generate_predictive_risk",
        user_id="analyst_web_client"
    )
    db.add(log_entry)
    db.commit()
    
    return predict_risk_grid(db, boundary.model_dump())

@router.get("/offenders")
def get_offenders(
    search: Optional[str] = Query(None, description="Search by name or Aadhaar"),
    db: Session = Depends(get_db)
):
    query = db.query(Entity)
    results = query.all()
    
    filtered = []
    for entity in results:
        try:
            demo = json.loads(entity.demographics) if entity.demographics else {}
        except Exception:
            demo = {}
            
        # Only list suspects
        if demo.get("role") != "Suspect":
            continue
            
        # Optional search matching
        if search:
            s_lower = search.lower()
            name_match = s_lower in entity.full_name.lower()
            aadhaar_match = entity.aadhaar_hash and s_lower in entity.aadhaar_hash.lower()
            
            # Check native district
            native_match = s_lower in demo.get("native_district", "").lower()
            
            if not (name_match or aadhaar_match or native_match):
                continue
                
        # Extract suspect records
        fp_vector = json.loads(entity.fingerprint_vector) if entity.fingerprint_vector else []
        
        filtered.append({
            "id": entity.id,
            "full_name": entity.full_name,
            "aadhaar_hash": entity.aadhaar_hash,
            "fingerprint_vector_sample": fp_vector[:5] if fp_vector else [],
            "demographics": demo
        })
        
    return filtered

@router.get("/incidents")
def get_incidents(
    crime_category: Optional[str] = None,
    limit: int = 50,
    db: Session = Depends(get_db)
):
    query = db.query(Incident)
    if crime_category:
        query = query.filter(Incident.crime_category == crime_category)
    incidents = query.order_by(Incident.timestamp.desc()).limit(limit).all()
    return incidents

@router.get("/audit-logs")
def get_audit_logs(limit: int = 50, db: Session = Depends(get_db)):
    return db.query(AuditLog).order_by(AuditLog.timestamp.desc()).limit(limit).all()

@router.post("/audit-logs")
def create_audit_log(payload: AuditLogCreate, db: Session = Depends(get_db)):
    log = AuditLog(
        query_string=payload.query_string,
        action_taken=payload.action_taken,
        user_id=payload.user_id
    )
    db.add(log)
    db.commit()
    db.refresh(log)
    return log
