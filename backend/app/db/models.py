import uuid
from sqlalchemy import Column, String, Float, DateTime, ForeignKey, Integer, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from datetime import datetime
from .session import Base

# Helper to support UUID as string in SQLite, but type UUID where possible
def generate_uuid():
    return str(uuid.uuid4())

class Incident(Base):
    __tablename__ = "incidents"

    id = Column(String, primary_key=True, default=generate_uuid)
    fir_number = Column(String, unique=True, nullable=False)
    station_id = Column(String, nullable=False)
    timestamp = Column(DateTime, default=datetime.utcnow, nullable=False)
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    mo_text = Column(Text, nullable=True)
    crime_category = Column(String, nullable=False)

    # Relationships
    associations = relationship("Association", back_populates="incident")

class Entity(Base):
    __tablename__ = "entities"

    id = Column(String, primary_key=True, default=generate_uuid)
    full_name = Column(String, nullable=False)
    aadhaar_hash = Column(String, nullable=True)
    fingerprint_vector = Column(Text, nullable=True)  # Stored as JSON string
    demographics = Column(Text, nullable=True)        # Stored as JSON string

class Association(Base):
    __tablename__ = "associations"

    id = Column(String, primary_key=True, default=generate_uuid)
    source_entity_id = Column(String, ForeignKey("entities.id"), nullable=False)
    target_entity_id = Column(String, ForeignKey("entities.id"), nullable=False)
    association_type = Column(String, nullable=False)  # e.g., "co-accused", "family", "associate"
    weight = Column(Integer, default=1, nullable=False)
    shared_incident_id = Column(String, ForeignKey("incidents.id"), nullable=True)

    # Relationships
    incident = relationship("Incident", back_populates="associations")
    source_entity = relationship("Entity", foreign_keys=[source_entity_id])
    target_entity = relationship("Entity", foreign_keys=[target_entity_id])

class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(Integer, primary_key=True, autoincrement=True)
    query_string = Column(Text, nullable=True)
    action_taken = Column(String, nullable=False)
    user_id = Column(String, nullable=False)
    timestamp = Column(DateTime, default=datetime.utcnow, nullable=False)
