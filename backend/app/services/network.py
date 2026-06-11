import networkx as nx
import json
from sqlalchemy.orm import Session
from ..db.models import Entity, Association, Incident

def compute_jaccard_similarity(db: Session, entity_a_id: str, entity_b_id: str) -> float:
    # Get all incident IDs for Entity A
    incidents_a = db.query(Association.shared_incident_id).filter(
        Association.source_entity_id == entity_a_id,
        Association.shared_incident_id.isnot(None)
    ).all()
    set_a = {r[0] for r in incidents_a}

    # Get all incident IDs for Entity B
    incidents_b = db.query(Association.shared_incident_id).filter(
        Association.source_entity_id == entity_b_id,
        Association.shared_incident_id.isnot(None)
    ).all()
    set_b = {r[0] for r in incidents_b}

    if not set_a or not set_b:
        return 0.0

    intersection = set_a.intersection(set_b)
    union = set_a.union(set_b)
    
    return float(len(intersection)) / len(union)

def generate_suspect_network(db: Session, suspect_id: str = None):
    G = nx.Graph()

    # Query all suspects
    suspects_query = db.query(Entity)
    suspects = suspects_query.all()
    
    suspect_map = {}
    for s in suspects:
        try:
            demo = json.loads(s.demographics) if s.demographics else {}
        except Exception:
            demo = {}
        # Only process actual suspects (exclude victims from default list nodes, or flag them)
        if demo.get("role") == "Suspect":
            suspect_map[s.id] = {
                "name": s.full_name,
                "risk": demo.get("risk_rating", "Low"),
                "native": demo.get("native_district", "Unknown")
            }

    # If a specific suspect_id is requested, we will build a sub-graph of their direct and second-degree connections
    if suspect_id and suspect_id in suspect_map:
        target_ids = {suspect_id}
        # First degree connections
        first_deg = db.query(Association).filter(
            (Association.source_entity_id == suspect_id) | (Association.target_entity_id == suspect_id)
        ).all()
        for assoc in first_deg:
            target_ids.add(assoc.source_entity_id)
            target_ids.add(assoc.target_entity_id)
            
        # Filter suspect list to active target ids
        active_suspects = {sid: sinfo for sid, sinfo in suspect_map.items() if sid in target_ids}
    else:
        active_suspects = suspect_map

    # Build network nodes
    nodes = []
    edges = []
    added_nodes = set()
    added_edges = set()

    # 1. Add Suspect Nodes
    for sid, sinfo in active_suspects.items():
        color_map = {"High": "#ff4d4d", "Medium": "#ffaa00", "Low": "#00ddff"}
        color = color_map.get(sinfo["risk"], "#00ddff")
        
        nodes.append({
            "id": sid,
            "label": sinfo["name"],
            "title": f"Suspect: {sinfo['name']}<br>Risk: {sinfo['risk']}<br>Native: {sinfo['native']}",
            "group": "suspects",
            "color": color,
            "size": 25 if sinfo["risk"] == "High" else 20
        })
        added_nodes.add(sid)

    # 2. Add Associations (Edges between Suspects)
    # We query co-accused and other associations between our active suspect set
    assoc_query = db.query(Association).filter(
        Association.source_entity_id.in_(active_suspects.keys()),
        Association.target_entity_id.in_(active_suspects.keys())
    )
    associations = assoc_query.all()

    for assoc in associations:
        # Prevent self loops or duplicate edges in undirected format
        edge_key = tuple(sorted([assoc.source_entity_id, assoc.target_entity_id]))
        if edge_key[0] == edge_key[1]:
            continue
            
        if edge_key not in added_edges:
            # Calculate Jaccard similarity for co-accused links
            jaccard = compute_jaccard_similarity(db, assoc.source_entity_id, assoc.target_entity_id)
            jaccard_lbl = f", Jaccard Sim: {round(jaccard, 2)}" if jaccard > 0 else ""
            
            edges.append({
                "from": assoc.source_entity_id,
                "to": assoc.target_entity_id,
                "label": assoc.association_type,
                "title": f"Type: {assoc.association_type}<br>Weight: {assoc.weight}{jaccard_lbl}",
                "value": assoc.weight,
                "color": {"color": "#6366f1", "highlight": "#a5b4fc"}
            })
            added_edges.add(edge_key)

    # 3. Add Incidents and Location Nodes for deep context
    # Get shared incidents related to our active suspects
    incident_query = db.query(Incident).join(
        Association, Association.shared_incident_id == Incident.id
    ).filter(
        Association.source_entity_id.in_(active_suspects.keys())
    )
    incidents = incident_query.distinct().all()

    for inc in incidents:
        inc_node_id = f"inc_{inc.id}"
        loc_node_id = f"loc_{inc.station_id}"
        
        # Add Incident Node
        if inc_node_id not in added_nodes:
            nodes.append({
                "id": inc_node_id,
                "label": inc.fir_number,
                "title": f"Incident: {inc.fir_number}<br>Category: {inc.crime_category}<br>Date: {inc.timestamp.date()}",
                "group": "incidents",
                "color": "#eab308", # Yellow
                "size": 15
            })
            added_nodes.add(inc_node_id)
            
        # Add Location Node
        if loc_node_id not in added_nodes:
            nodes.append({
                "id": loc_node_id,
                "label": inc.station_id.split("_")[-1], # Station Name
                "title": f"Police Station: {inc.station_id.replace('_', ' ')}",
                "group": "locations",
                "color": "#10b981", # Green
                "size": 18
            })
            added_nodes.add(loc_node_id)
            
        # Link Location to Incident
        loc_edge_key = (inc_node_id, loc_node_id)
        if loc_edge_key not in added_edges:
            edges.append({
                "from": inc_node_id,
                "to": loc_node_id,
                "label": "located_at",
                "title": "Incident occurred in this jurisdiction",
                "value": 1,
                "color": {"color": "#10b981", "opacity": 0.4}
            })
            added_edges.add(loc_edge_key)

        # Link Suspects to Incident
        suspect_assocs = db.query(Association.source_entity_id).filter(
            Association.shared_incident_id == inc.id,
            Association.source_entity_id.in_(active_suspects.keys())
        ).distinct().all()
        
        for r in suspect_assocs:
            sus_id = r[0]
            sus_edge_key = (sus_id, inc_node_id)
            if sus_edge_key not in added_edges:
                edges.append({
                    "from": sus_id,
                    "to": inc_node_id,
                    "label": "involved_in",
                    "title": f"Suspect involved in FIR {inc.fir_number}",
                    "value": 2,
                    "color": {"color": "#f59e0b", "opacity": 0.6}
                })
                added_edges.add(sus_edge_key)

    return {
        "nodes": nodes,
        "edges": edges
    }
