import numpy as np
from datetime import datetime, timedelta
from sqlalchemy import func
from sqlalchemy.orm import Session
from ..db.models import Incident
from sklearn.cluster import DBSCAN

def calculate_hotspots(db: Session, crime_type: str = None, start_date: datetime = None, end_date: datetime = None):
    # Query incidents
    query = db.query(Incident)
    if crime_type and crime_type != "All":
        query = query.filter(Incident.crime_category == crime_type)
    if start_date:
        query = query.filter(Incident.timestamp >= start_date)
    if end_date:
        query = query.filter(Incident.timestamp <= end_date)
        
    incidents = query.all()
    if not incidents:
        return {"type": "FeatureCollection", "features": []}

    # Extract coordinates
    coords = np.array([[inc.longitude, inc.latitude] for inc in incidents])
    
    # 1. Run DBSCAN for spatial clustering (ST_ClusterDBSCAN equivalent)
    # eps is in degrees (roughly 0.01 deg = 1.1 km)
    dbscan = DBSCAN(eps=0.015, min_samples=3)
    labels = dbscan.fit_predict(coords)
    
    features = []
    
    # Add individual incidents with cluster labels and mock intensities
    for idx, inc in enumerate(incidents):
        cluster_id = int(labels[idx])
        intensity = 0.8 if cluster_id != -1 else 0.3
        
        features.append({
            "type": "Feature",
            "id": inc.id,
            "geometry": {
                "type": "Point",
                "coordinates": [inc.longitude, inc.latitude]
            },
            "properties": {
                "fir_number": inc.fir_number,
                "station_id": inc.station_id,
                "timestamp": inc.timestamp.isoformat(),
                "crime_category": inc.crime_category,
                "mo_text": inc.mo_text,
                "cluster_id": cluster_id,
                "intensity": intensity
            }
        })
        
    # 2. Build grid cells for Kernel Density Estimation (KDE)
    # Let's generate a dynamic bounding box and compute densities at grid corners
    lons = coords[:, 0]
    lats = coords[:, 1]
    
    min_lon, max_lon = lons.min() - 0.02, lons.max() + 0.02
    min_lat, max_lat = lats.min() - 0.02, lats.max() + 0.02
    
    # Build 15x15 evaluation grid
    grid_lon, grid_lat = np.meshgrid(
        np.linspace(min_lon, max_lon, 15),
        np.linspace(min_lat, max_lat, 15)
    )
    
    # KDE formula: f(x, y) = 1/(n * h^2) * sum( K( dist / h ) )
    # Gaussian Kernel: K(u) = exp(-u^2 / 2) / sqrt(2*pi)
    h = 0.015 # bandwidth parameter
    n = len(coords)
    
    grid_density = np.zeros(grid_lon.shape)
    for i in range(grid_lon.shape[0]):
        for j in range(grid_lon.shape[1]):
            gx, gy = grid_lon[i, j], grid_lat[i, j]
            dists = np.sqrt((coords[:, 0] - gx)**2 + (coords[:, 1] - gy)**2)
            # Evaluate Gaussian Kernel
            kernels = np.exp(-0.5 * (dists / h)**2) / (np.sqrt(2 * np.pi))
            grid_density[i, j] = np.sum(kernels) / (n * (h**2))
            
    # Normalize density scores between 0 and 1
    max_dens = grid_density.max() if grid_density.max() > 0 else 1.0
    grid_density = grid_density / max_dens
    
    # Generate spatial grid cell polygons for client rendering (above threshold)
    cell_width = (max_lon - min_lon) / 14
    cell_height = (max_lat - min_lat) / 14
    
    for i in range(grid_lon.shape[0] - 1):
        for j in range(grid_lon.shape[1] - 1):
            d_val = float(grid_density[i, j])
            if d_val > 0.15: # Filter out background noise
                x0 = float(grid_lon[i, j])
                y0 = float(grid_lat[i, j])
                x1 = x0 + cell_width
                y1 = y0 + cell_height
                
                features.append({
                    "type": "Feature",
                    "geometry": {
                        "type": "Polygon",
                        "coordinates": [[
                            [x0, y0],
                            [x1, y0],
                            [x1, y1],
                            [x0, y1],
                            [x0, y0]
                        ]]
                    },
                    "properties": {
                        "is_hotspot_cell": True,
                        "intensity": d_val
                    }
                })
                
    return {
        "type": "FeatureCollection",
        "features": features
    }

def get_emerging_alerts(db: Session):
    # Calculate volume of crimes in last 7 days, and compare with historical weekly volumes
    end_date = datetime.now()
    seven_days_ago = end_date - timedelta(days=7)
    
    # Total historical window: e.g. 90 days
    hist_start = end_date - timedelta(days=90)
    
    categories = db.query(Incident.crime_category).distinct().all()
    categories = [c[0] for c in categories]
    
    alerts = []
    
    for cat in categories:
        # Current 7-day count
        curr_count = db.query(Incident).filter(
            Incident.crime_category == cat,
            Incident.timestamp >= seven_days_ago
        ).count()
        
        # Split history into weekly bins
        weekly_counts = []
        for w in range(1, 12): # 11 weeks of history
            w_end = seven_days_ago - timedelta(weeks=w-1)
            w_start = seven_days_ago - timedelta(weeks=w)
            
            w_count = db.query(Incident).filter(
                Incident.crime_category == cat,
                Incident.timestamp >= w_start,
                Incident.timestamp < w_end
            ).count()
            weekly_counts.append(w_count)
            
        # Compute mean and standard deviation
        weekly_counts = np.array(weekly_counts)
        mean_hist = float(np.mean(weekly_counts))
        std_hist = float(np.std(weekly_counts))
        
        if std_hist == 0:
            std_hist = 0.5 # Avoid division by zero
            
        z_score = (curr_count - mean_hist) / std_hist
        
        # Determine status
        is_anomaly = abs(z_score) > 1.64
        severity = "High" if z_score > 2.0 else ("Medium" if z_score > 1.5 else "Low")
        
        alerts.append({
            "category": cat,
            "current_week_count": curr_count,
            "historical_weekly_mean": round(mean_hist, 2),
            "z_score": round(z_score, 2),
            "is_anomaly": is_anomaly,
            "severity": severity,
            "message": f"Crime category '{cat}' shows a count of {curr_count} cases this week (Historical Avg: {round(mean_hist, 1)}). Z-score: {round(z_score, 2)}."
        })
        
    return alerts
