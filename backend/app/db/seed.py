import uuid
import random
import hashlib
import json
from datetime import datetime, timedelta
from sqlalchemy.orm import Session
from .session import Base, engine
from .models import Incident, Entity, Association, AuditLog

# Configuration
DISTRICTS = {
    "Bengaluru": {"lat": 12.9716, "lon": 77.5946, "stations": ["Koramangala", "Indiranagar", "Jayanagar", "Whitefield", "Peenya"]},
    "Mysuru": {"lat": 12.2958, "lon": 76.6394, "stations": ["Lashkar", "Mandi", "Devaraja", "Vidyaranyapuram"]},
    "Mangaluru": {"lat": 12.9141, "lon": 74.8560, "stations": ["Urwa", "Kadri", "Pandeshwar", "Bunder"]},
    "Hubballi": {"lat": 15.3647, "lon": 75.1240, "stations": ["Suburban", "Keshwapur", "Gokul Road", "Bendigeri"]},
    "Belagavi": {"lat": 15.8497, "lon": 74.4977, "stations": ["Khade Bazar", "Market", "Shahapur", "Udyambag"]}
}

CRIME_CATEGORIES = ["Cybercrime", "Theft/Robbery", "Assault", "Homicide", "Narcotics"]

MO_PATTERNS = {
    "Cybercrime": [
        "Phishing link sent via SMS claiming KYC update required. Victim entered bank credentials, funds transferred immediately.",
        "Fraudster posing as electricity board officer called victim requesting screen-sharing app download to pay pending bill.",
        "Online work-from-home scam where victim was asked to review hotels/videos on Telegram for high returns, later extorted.",
        "Social media account spoofing: created fake profile of victim's relative, requested emergency medical funds."
    ],
    "Theft/Robbery": [
        "Lurking house-trespass by night: locked residential house broken into using heavy iron rod. Gold ornaments stolen from steel locker.",
        "Two unidentified suspects on a black motorcycle without license plates snatched a gold chain from a female pedestrian.",
        "Two-wheeler theft: locked motorcycle parked outside commercial complex stolen using a duplicate/master key.",
        "Armed robbery: suspects threatened shopkeeper at knife-point at late night and fled with cash register contents."
    ],
    "Assault": [
        "Heated argument between two groups at local tea shop escalated to physical brawl. Wooden sticks used as weapons.",
        "Road rage incident: confrontation over minor traffic collision led to physical assault using motorcycle helmet.",
        "Group clash during community festival over loud music. Three victims sustained minor laceration wounds.",
        "Land dispute argument between neighbors escalated; suspects assaulted victim using agricultural tools."
    ],
    "Homicide": [
        "Pre-meditated attack: suspect assaulted victim with sharp-edged weapon (machete) near railway track due to prior personal enmity.",
        "Body found in isolated layout: victim strangulated with a nylon rope, hands tied behind back. Suspects unidentified.",
        "Domestic dispute escalated; suspect hit victim with a stone pestle, causing fatal head injuries."
    ],
    "Narcotics": [
        "Police raid conducted based on credible intelligence. Suspects caught selling MDMA pills to college students near transit hub.",
        "Inter-state drug smuggling: truck intercepted carrying packets of ganja (marijuana) concealed in false ceiling of cargo hold.",
        "Possession of commercial quantity of brown sugar. Suspect arrested from local bus stand with contraband."
    ]
}

SUSPECT_NAMES = [
    "Ramesh Kumar", "Suresh Gowda", "Manjunath H.", "Anand Shettar", "Karthik R.",
    "Shakeel Ahmed", "Vikram Patil", "Naveen Prasad", "Syed Imran", "Praveen Nayak",
    "Girish M.", "Raghavendra Rao", "Shanth Kumar", "Imtiaz Khan", "Dharshan S."
]

VICTIM_NAMES = [
    "Sunitha Rao", "Rajesh Gowda", "Vijay Laxmi", "Appanna Swamy", "Sneha K.",
    "Mohammed Ali", "Shruti Hegde", "Basavaraj M.", "Deepak Shenoy", "Geetha Patil"
]

def generate_fingerprint():
    # 128 float values
    return json.dumps([round(random.uniform(-1, 1), 4) for _ in range(128)])

def generate_aadhaar():
    raw = str(random.randint(100000000000, 999999999999))
    return hashlib.sha256(raw.encode()).hexdigest()[:32]

def seed_db(db: Session):
    # Clear existing data
    db.query(Association).delete()
    db.query(Entity).delete()
    db.query(Incident).delete()
    db.query(AuditLog).delete()
    db.commit()

    print("Seeding database...")

    # 1. Create Suspect Entities
    suspect_entities = []
    for name in SUSPECT_NAMES:
        demographics = {
            "age": random.randint(22, 55),
            "gender": "Male",
            "native_district": random.choice(list(DISTRICTS.keys())),
            "risk_rating": random.choice(["High", "Medium", "Low"]),
            "arrest_record_count": random.randint(1, 8),
            "role": "Suspect"
        }
        entity = Entity(
            id=str(uuid.uuid4()),
            full_name=name,
            aadhaar_hash=generate_aadhaar(),
            fingerprint_vector=generate_fingerprint(),
            demographics=json.dumps(demographics)
        )
        db.add(entity)
        suspect_entities.append(entity)

    # 2. Create Victim Entities
    victim_entities = []
    for name in VICTIM_NAMES:
        demographics = {
            "age": random.randint(18, 70),
            "gender": random.choice(["Male", "Female"]),
            "native_district": random.choice(list(DISTRICTS.keys())),
            "role": "Victim"
        }
        entity = Entity(
            id=str(uuid.uuid4()),
            full_name=name,
            aadhaar_hash=generate_aadhaar(),
            fingerprint_vector=None,
            demographics=json.dumps(demographics)
        )
        db.add(entity)
        victim_entities.append(entity)

    db.commit()

    # 3. Generate Incidents (approx 150 incidents over last 90 days to populate hotspots and timelines)
    incidents = []
    base_date = datetime.now() - timedelta(days=90)
    
    # Let's create specific hotspots by concentrating coords
    # Hotspot A: Koramangala / Jayanagar (Bengaluru)
    # Hotspot B: Lashkar / Mandi (Mysuru)
    # Hotspot C: Kadri (Mangaluru)

    for i in range(150):
        district_name = random.choice(list(DISTRICTS.keys()))
        dist_info = DISTRICTS[district_name]
        station = random.choice(dist_info["stations"])
        
        # Inject tighter coordinate clusters for hotspots
        if district_name == "Bengaluru" and random.random() < 0.6:
            # Concentrated hotspot in Koramangala
            lat = 12.934 + random.normalvariate(0, 0.005)
            lon = 77.619 + random.normalvariate(0, 0.005)
        elif district_name == "Mysuru" and random.random() < 0.6:
            # Concentrated hotspot in Devaraja
            lat = 12.308 + random.normalvariate(0, 0.006)
            lon = 76.653 + random.normalvariate(0, 0.006)
        else:
            # Random within district
            lat = dist_info["lat"] + random.uniform(-0.04, 0.04)
            lon = dist_info["lon"] + random.uniform(-0.04, 0.04)

        crime_cat = random.choice(CRIME_CATEGORIES)
        mo_text = random.choice(MO_PATTERNS[crime_cat])
        
        # Create simulated timestamp in past 90 days
        timestamp = base_date + timedelta(
            days=random.randint(0, 89),
            hours=random.randint(0, 23),
            minutes=random.randint(0, 59)
        )

        fir_num = f"FIR-{timestamp.year}-{district_name[:3].upper()}-{1000 + i}"
        
        incident = Incident(
            id=str(uuid.uuid4()),
            fir_number=fir_num,
            station_id=f"{district_name}_{station}",
            timestamp=timestamp,
            latitude=lat,
            longitude=lon,
            mo_text=mo_text,
            crime_category=crime_cat
        )
        db.add(incident)
        incidents.append(incident)

    db.commit()

    # 4. Create Associations (Connect suspects to incidents and to each other)
    # Suspects involved in specific incidents
    for incident in incidents:
        # 30% chance an incident has suspects
        if random.random() < 0.4:
            involved_suspects = random.sample(suspect_entities, k=random.randint(1, 3))
            for suspect in involved_suspects:
                # Associate Suspect to Incident
                # (represented via direct source_entity_id -> victim, or we create co-accused graph links)
                pass
            
            # If 2 or more suspects are in the same incident, they are co-accused!
            if len(involved_suspects) >= 2:
                for idx_a in range(len(involved_suspects)):
                    for idx_b in range(idx_a + 1, len(involved_suspects)):
                        s1 = involved_suspects[idx_a]
                        s2 = involved_suspects[idx_b]
                        
                        # Add directional edges for graph mapping
                        db.add(Association(
                            id=str(uuid.uuid4()),
                            source_entity_id=s1.id,
                            target_entity_id=s2.id,
                            association_type="co-accused",
                            weight=random.randint(1, 3),
                            shared_incident_id=incident.id
                        ))
                        # Reverse link
                        db.add(Association(
                            id=str(uuid.uuid4()),
                            source_entity_id=s2.id,
                            target_entity_id=s1.id,
                            association_type="co-accused",
                            weight=random.randint(1, 3),
                            shared_incident_id=incident.id
                        ))
                        
            # Link a victim
            victim = random.choice(victim_entities)
            for suspect in involved_suspects:
                db.add(Association(
                    id=str(uuid.uuid4()),
                    source_entity_id=suspect.id,
                    target_entity_id=victim.id,
                    association_type="accused-victim",
                    weight=1,
                    shared_incident_id=incident.id
                ))

    # Add some static family/associate links between suspects to enrich the graph
    for _ in range(15):
        s1, s2 = random.sample(suspect_entities, 2)
        assoc_type = random.choice(["brother", "associate", "gang_member"])
        db.add(Association(
            id=str(uuid.uuid4()),
            source_entity_id=s1.id,
            target_entity_id=s2.id,
            association_type=assoc_type,
            weight=random.randint(2, 5),
            shared_incident_id=None
        ))

    # 5. Add Audit Logs
    audit_events = [
        ("user_query_hotspots", "Queried spatiotemporal hotspots for cybercrime", "officer_1289"),
        ("user_query_network", "Queried suspect network link for Ramesh Kumar", "officer_1289"),
        ("user_run_risk_grid", "Calculated predictive risk scoring for Bengaluru East zone", "analyst_4021"),
        ("user_aadhaar_lookup", "Performed Aadhaar hash match check on suspect ID", "officer_1044")
    ]
    for action, query, uid in audit_events:
        db.add(AuditLog(
            query_string=query,
            action_taken=action,
            user_id=uid,
            timestamp=datetime.now() - timedelta(minutes=random.randint(10, 600))
        ))

    db.commit()
    print("Database seeding completed successfully!")

if __name__ == "__main__":
    from .session import SessionLocal
    # Create the tables
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_db(db)
    finally:
        db.close()
