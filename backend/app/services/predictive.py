import numpy as np
import pandas as pd
import uuid
from datetime import datetime, timedelta
from sqlalchemy.orm import Session
from ..db.models import Incident
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
from sklearn.ensemble import RandomForestClassifier

def predict_risk_grid(db: Session, grid_boundary: dict = None):
    # Fetch all incidents
    incidents = db.query(Incident).all()
    if len(incidents) < 10:
        # Fallback if too few incidents
        return []

    # Prepare DataFrame for training
    data = []
    for inc in incidents:
        data.append({
            "lat": inc.latitude,
            "lon": inc.longitude,
            "hour": inc.timestamp.hour,
            "day_of_week": inc.timestamp.weekday(),
            "category": inc.crime_category
        })
    df = pd.DataFrame(data)

    # Define bounding box
    if grid_boundary:
        # Grid boundaries passed by client
        # Example format: {"north": 13.1, "south": 12.8, "east": 77.7, "west": 77.4}
        north = grid_boundary.get("north") or df["lat"].max()
        south = grid_boundary.get("south") or df["lat"].min()
        east = grid_boundary.get("east") or df["lon"].max()
        west = grid_boundary.get("west") or df["lon"].min()
    else:
        # Default bounding box (centered on Bengaluru if no boundary passed)
        north, south = df["lat"].max() + 0.05, df["lat"].min() - 0.05
        east, west = df["lon"].max() + 0.05, df["lon"].min() - 0.05

    # Create grid cells (12x12 grid)
    lat_steps = np.linspace(south, north, 12)
    lon_steps = np.linspace(west, east, 12)

    # Let's train a simple model predicting incidence
    # To do this: generate mock negative samples (no crime) and positive samples (crime occurred)
    # Features: lat, lon, hour, day_of_week
    # Label: 1 (crime occurred), 0 (no crime)
    
    # Positive samples:
    X_pos = df[["lat", "lon", "hour", "day_of_week"]].values
    y_pos = np.ones(len(X_pos))
    
    # Negative samples (random coordinates/times where crime did NOT occur)
    neg_lats = np.random.uniform(south, north, len(X_pos))
    neg_lons = np.random.uniform(west, east, len(X_pos))
    neg_hours = np.random.randint(0, 24, len(X_pos))
    neg_dows = np.random.randint(0, 7, len(X_pos))
    
    X_neg = np.column_stack([neg_lats, neg_lons, neg_hours, neg_dows])
    y_neg = np.zeros(len(X_pos))
    
    X = np.vstack([X_pos, X_neg])
    y = np.concatenate([y_pos, y_neg])
    
    # Train Random Forest Classifier
    clf = RandomForestClassifier(n_estimators=10, random_state=42)
    clf.fit(X, y)

    # Predict grid cell risk levels for the next 72 hours
    # We evaluate for various hours (e.g. Peak times like 22:00, 02:00, 14:00) and average
    prediction_cells = []
    
    cell_w = (east - west) / 11
    cell_h = (north - south) / 11
    
    test_hours = [2, 10, 15, 22] # sample time slots over upcoming 72 hours
    test_dow = (datetime.now().weekday() + 1) % 7 # tomorrow
    
    for i in range(len(lat_steps) - 1):
        for j in range(len(lon_steps) - 1):
            lat_c = lat_steps[i] + cell_h/2
            lon_c = lon_steps[j] + cell_w/2
            
            # Predict probability across sample hours
            probs = []
            for h in test_hours:
                prob = clf.predict_proba([[lat_c, lon_c, h, test_dow]])[0][1]
                probs.append(prob)
            
            mean_prob = float(np.mean(probs))
            
            # Add spatial cell polygon
            prediction_cells.append({
                "lat": lat_c,
                "lon": lon_c,
                "bounds": [
                    [lat_steps[i], lon_steps[j]],
                    [lat_steps[i] + cell_h, lon_steps[j] + cell_w]
                ],
                "risk_probability": round(mean_prob, 3),
                "risk_level": "High" if mean_prob > 0.65 else ("Medium" if mean_prob > 0.4 else "Low")
            })

    return prediction_cells

def cluster_modus_operandi(db: Session):
    incidents = db.query(Incident).filter(Incident.mo_text.isnot(None)).all()
    if len(incidents) < 3:
        return []

    texts = [inc.mo_text for inc in incidents]
    
    # Compute TF-IDF Vectors
    vectorizer = TfidfVectorizer(stop_words="english")
    tfidf_matrix = vectorizer.fit_transform(texts)
    
    # Pairwise Cosine Similarity
    sim_matrix = cosine_similarity(tfidf_matrix)
    
    clusters = []
    visited = set()
    
    for idx, inc in enumerate(incidents):
        if idx in visited:
            continue
            
        # Find all incidents with similarity > 0.38
        similar_indices = np.where(sim_matrix[idx] > 0.38)[0]
        
        if len(similar_indices) > 1: # Only create a cluster if 2+ incidents match
            cluster_members = []
            for s_idx in similar_indices:
                visited.add(s_idx)
                matched_inc = incidents[s_idx]
                cluster_members.append({
                    "id": matched_inc.id,
                    "fir_number": matched_inc.fir_number,
                    "station_id": matched_inc.station_id,
                    "timestamp": matched_inc.timestamp.isoformat(),
                    "crime_category": matched_inc.crime_category,
                    "mo_text": matched_inc.mo_text
                })
                
            # Extract common terms (highest TF-IDF features in the cluster)
            cluster_matrix = tfidf_matrix[similar_indices]
            mean_tfidf = np.array(cluster_matrix.mean(axis=0)).flatten()
            top_word_indices = mean_tfidf.argsort()[-4:][::-1]
            feature_names = vectorizer.get_feature_names_out()
            keywords = [feature_names[w_idx] for w_idx in top_word_indices if mean_tfidf[w_idx] > 0.05]
            
            clusters.append({
                "cluster_id": str(uuid.uuid4())[:8],
                "keywords": keywords,
                "representative_mo": inc.mo_text,
                "cases_count": len(cluster_members),
                "incidents": cluster_members
            })
            
    return clusters
