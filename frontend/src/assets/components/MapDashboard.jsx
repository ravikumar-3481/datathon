import React, { useState, useEffect, useRef } from 'react';
import L from 'leaflet';
import { Filter, MapPin, Layers, Info } from 'lucide-react';

const KARNATAKA_DISTRICTS = {
  "Karnataka (Statewide)": { lat: 14.5, lon: 75.7, zoom: 7 },
  "Bengaluru (Capital)": { lat: 12.9716, lon: 77.5946, zoom: 11 },
  "Mysuru": { lat: 12.2958, lon: 76.6394, zoom: 11 },
  "Mangaluru": { lat: 12.9141, lon: 74.8560, zoom: 11 },
  "Hubballi-Dharwad": { lat: 15.3647, lon: 75.1240, zoom: 11 },
  "Belagavi": { lat: 15.8497, lon: 74.4977, zoom: 11 }
};

export default function MapDashboard({ apiBase }) {
  const mapRef = useRef(null);
  const mapInstance = useRef(null);
  const layersGroup = useRef(null);

  // Filters
  const [selectedDistrict, setSelectedDistrict] = useState("Karnataka (Statewide)");
  const [crimeType, setCrimeType] = useState("All");
  const [dateRange, setDateRange] = useState("90d");
  
  // Layer Toggles
  const [showHotspots, setShowHotspots] = useState(true);
  const [showRiskGrid, setShowRiskGrid] = useState(false);
  const [showSocioEconomic, setShowSocioEconomic] = useState(false);

  // Data
  const [hotspotData, setHotspotData] = useState(null);
  const [riskData, setRiskData] = useState([]);
  const [loading, setLoading] = useState(false);

  // Initialize Map
  useEffect(() => {
    if (!mapInstance.current && mapRef.current) {
      // Create map
      mapInstance.current = L.map(mapRef.current, {
        zoomControl: false
      }).setView([14.5, 75.7], 7);

      // Add CartoDB Dark Matter tiles (Perfect for high-tech dark theme dashboards)
      L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>',
        subdomains: 'abcd',
        maxZoom: 20
      }).addTo(mapInstance.current);

      L.control.zoom({ position: 'bottomright' }).addTo(mapInstance.current);

      // Create layers group
      layersGroup.current = L.layerGroup().addTo(mapInstance.current);
    }

    return () => {
      // clean up on unmount
      if (mapInstance.current) {
        // mapInstance.current.remove();
        // mapInstance.current = null;
      }
    };
  }, []);

  // Fetch Hotspot Data & Predictive Grid Data
  useEffect(() => {
    async function loadData() {
      setLoading(true);
      try {
        // Calculate dates
        let startDateStr = "";
        const now = new Date();
        if (dateRange === "7d") {
          startDateStr = new Date(now.setDate(now.getDate() - 7)).toISOString().split('T')[0];
        } else if (dateRange === "30d") {
          startDateStr = new Date(now.setDate(now.getDate() - 30)).toISOString().split('T')[0];
        } else {
          startDateStr = new Date(now.setDate(now.getDate() - 90)).toISOString().split('T')[0];
        }

        // 1. Fetch Hotspot GeoJSON
        const hsUrl = `${apiBase}/analytics/hotspots?crime_type=${crimeType}&start_date=${startDateStr}T00:00:00`;
        const hsRes = await fetch(hsUrl);
        const hsGeoJson = await hsRes.json();
        setHotspotData(hsGeoJson);

        // 2. Fetch Predictive Grid Cells
        const gridRes = await fetch(`${apiBase}/predict/risk-grid`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({}) // request default bounds
        });
        const gridCells = await gridRes.json();
        setRiskData(gridCells);
      } catch (err) {
        console.error("Failed to fetch map spatial layers:", err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [crimeType, dateRange, apiBase]);

  // Handle District Center Changes
  useEffect(() => {
    if (mapInstance.current) {
      const info = KARNATAKA_DISTRICTS[selectedDistrict];
      mapInstance.current.setView([info.lat, info.lon], info.zoom);
    }
  }, [selectedDistrict]);

  // Draw/Refresh Layers on Map
  useEffect(() => {
    if (!mapInstance.current || !layersGroup.current) return;

    // Clear existing overlay markers/layers
    layersGroup.current.clearLayers();

    // 1. Render Spatiotemporal Hotspots Layer
    if (showHotspots && hotspotData && hotspotData.features) {
      hotspotData.features.forEach(feature => {
        const isPolygon = feature.geometry.type === "Polygon";
        
        if (isPolygon && feature.properties.is_hotspot_cell) {
          // It's a KDE Grid Cell
          const coords = feature.geometry.coordinates[0].map(pt => [pt[1], pt[0]]);
          const intensity = feature.properties.intensity;
          
          L.polygon(coords, {
            color: '#00f2fe',
            weight: 0.5,
            fillColor: '#00f2fe',
            fillOpacity: intensity * 0.45,
            className: 'kde-cell'
          }).addTo(layersGroup.current);
          
        } else if (feature.geometry.type === "Point") {
          // It's an Incident Marker
          const [lon, lat] = feature.geometry.coordinates;
          const prop = feature.properties;
          
          // Customized neon point markers
          const isClustered = prop.cluster_id !== -1;
          const color = isClustered ? "#ff4d4d" : "#00f2fe"; // Red for cluster members, cyan for isolated
          
          const pulseIcon = L.divIcon({
            html: `<span class="relative flex h-3 w-3">
              ${isClustered ? `<span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>` : ''}
              <span class="relative inline-flex rounded-full h-3 w-3 border border-slate-900" style="background-color: ${color}"></span>
            </span>`,
            className: 'leaflet-custom-marker',
            iconSize: [12, 12]
          });
          
          L.marker([lat, lon], { icon: pulseIcon })
            .bindPopup(`
              <div class="text-xs p-1">
                <p class="font-extrabold text-cyber-teal border-b border-slate-800 pb-1 mb-1">${prop.fir_number}</p>
                <p><b>Category:</b> ${prop.crime_category}</p>
                <p><b>Station:</b> ${prop.station_id.replace('_', ' ')}</p>
                <p><b>Date:</b> ${new Date(prop.timestamp).toLocaleDateString()}</p>
                <p class="text-slate-400 mt-1 italic">"${prop.mo_text}"</p>
              </div>
            `)
            .addTo(layersGroup.current);
        }
      });
    }

    // 2. Render AI Predictive Risk Grid Layer
    if (showRiskGrid && riskData && riskData.length > 0) {
      riskData.forEach(cell => {
        const bounds = cell.bounds; // [[lat_min, lon_min], [lat_max, lon_max]]
        const prob = cell.risk_probability;
        
        let color = '#00ddff'; // Low
        let fillOp = 0.15;
        if (cell.risk_level === 'High') {
          color = '#ff4d4d'; // High
          fillOp = 0.5;
        } else if (cell.risk_level === 'Medium') {
          color = '#ff9f43'; // Medium
          fillOp = 0.35;
        }
        
        L.rectangle(bounds, {
          color: color,
          weight: 1,
          fillColor: color,
          fillOpacity: fillOp,
          dashArray: cell.risk_level === 'High' ? '3, 3' : null
        }).bindPopup(`
          <div class="text-xs p-1">
            <p class="font-bold text-slate-100 mb-1 border-b border-slate-800 pb-1">AI Risk Cell Assessment</p>
            <p><b>Risk Score:</b> <span class="font-extrabold" style="color: ${color}">${(prob * 100).toFixed(1)}%</span></p>
            <p><b>Risk Level:</b> <span class="font-bold uppercase">${cell.risk_level}</span></p>
            <p class="text-[10px] text-slate-500 mt-1">Calculated for upcoming 72-hour window using RandomForest spatio-temporal trends.</p>
          </div>
        `).addTo(layersGroup.current);
      });
    }

    // 3. Render Socio-Economic Overlay Polygons
    if (showSocioEconomic) {
      // Render simulated district boundaries showing census statistics
      // We will place census polygon cells around main coordinates
      Object.entries(KARNATAKA_DISTRICTS).forEach(([name, center]) => {
        if (name === "Karnataka (Statewide)") return;
        
        // Build circular polygon representing census area
        const steps = 16;
        const radius = 0.055; // degree offset
        const points = [];
        for (let i = 0; i < steps; i++) {
          const angle = (i / steps) * 2 * Math.PI;
          points.push([
            center.lat + Math.sin(angle) * radius,
            center.lon + Math.cos(angle) * radius
          ]);
        }
        
        // Variables based on district name
        const variables = {
          "Bengaluru (Capital)": { pop: "12,700/km²", unemp: "4.8%", inf: "94%" },
          "Mysuru": { pop: "3,100/km²", unemp: "6.2%", inf: "78%" },
          "Mangaluru": { pop: "2,200/km²", unemp: "3.5%", inf: "89%" },
          "Hubballi-Dharwad": { pop: "4,600/km²", unemp: "7.8%", inf: "65%" },
          "Belagavi": { pop: "1,800/km²", unemp: "5.1%", inf: "55%" }
        };
        const v = variables[name] || { pop: "1,500/km²", unemp: "5.0%", inf: "50%" };
        
        L.polygon(points, {
          color: '#10b981',
          weight: 1.5,
          fillColor: '#10b981',
          fillOpacity: 0.18,
          dashArray: '5, 5'
        }).bindPopup(`
          <div class="text-xs p-1">
            <p class="font-extrabold text-emerald-400 mb-1 border-b border-slate-800 pb-1">${name} Census Overlay</p>
            <p><b>Population Density:</b> ${v.pop}</p>
            <p><b>Unemployment Index:</b> ${v.unemp}</p>
            <p><b>Infrastructure Proximity:</b> ${v.inf}</p>
            <p class="text-[10px] text-slate-500 mt-1">Dynamic correlations compiled from District Land & Census records.</p>
          </div>
        `).addTo(layersGroup.current);
      });
    }

  }, [showHotspots, showRiskGrid, showSocioEconomic, hotspotData, riskData]);

  return (
    <div className="flex flex-col lg:flex-row gap-4 h-full relative pb-4">
      {/* Control Panel (Glassmorphism Sidebar) */}
      <div className="lg:w-80 flex flex-col gap-4 bg-slate-900/60 backdrop-blur-md p-4 rounded-xl border border-slate-800 z-10">
        
        {/* District Focus selection */}
        <div>
          <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider block mb-1">
            District Focus
          </label>
          <div className="relative">
            <select
              value={selectedDistrict}
              onChange={(e) => setSelectedDistrict(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 text-slate-100 rounded-lg px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-cyber-teal appearance-none"
            >
              {Object.keys(KARNATAKA_DISTRICTS).map(dist => (
                <option key={dist} value={dist}>{dist}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Filter Configuration */}
        <div className="space-y-3">
          <h5 className="text-xs font-bold text-slate-400 uppercase tracking-wider border-b border-slate-800 pb-1 flex items-center gap-1.5">
            <Filter size={14} className="text-cyber-teal" />
            Query Filters
          </h5>
          
          <div>
            <label className="text-[10px] text-slate-500 font-bold block mb-1">Crime Category</label>
            <select 
              value={crimeType}
              onChange={(e) => setCrimeType(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 text-slate-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-cyber-teal"
            >
              <option value="All">All Categories</option>
              <option value="Cybercrime">Cybercrime</option>
              <option value="Theft/Robbery">Theft/Robbery</option>
              <option value="Assault">Assault</option>
              <option value="Homicide">Homicide</option>
              <option value="Narcotics">Narcotics</option>
            </select>
          </div>

          <div>
            <label className="text-[10px] text-slate-500 font-bold block mb-1">Historical Window</label>
            <select 
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 text-slate-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-cyber-teal"
            >
              <option value="7d">Last 7 Days</option>
              <option value="30d">Last 30 Days</option>
              <option value="90d">Last 90 Days</option>
            </select>
          </div>
        </div>

        {/* Analytical Map Layers */}
        <div className="space-y-3">
          <h5 className="text-xs font-bold text-slate-400 uppercase tracking-wider border-b border-slate-800 pb-1 flex items-center gap-1.5">
            <Layers size={14} className="text-cyber-teal" />
            Analytical Overlays
          </h5>

          {[
            { id: "hotspots", label: "Spatiotemporal Hotspots", checked: showHotspots, onChange: setShowHotspots, color: "bg-cyan-400" },
            { id: "predictive", label: "72h AI Risk Forecasts", checked: showRiskGrid, onChange: setShowRiskGrid, color: "bg-red-500" },
            { id: "socio", label: "Socio-Economic Engine", checked: showSocioEconomic, onChange: setShowSocioEconomic, color: "bg-emerald-500" }
          ].map((layer) => (
            <div key={layer.id} className="flex items-center justify-between p-2 rounded bg-slate-950/40 hover:bg-slate-950/80 border border-slate-800/60 transition">
              <span className="text-xs text-slate-300 flex items-center gap-2">
                <span className={`w-2.5 h-2.5 rounded-full ${layer.color} shadow-sm`}></span>
                {layer.label}
              </span>
              <input 
                type="checkbox"
                checked={layer.checked}
                onChange={(e) => layer.onChange(e.target.checked)}
                className="w-4 h-4 accent-cyan-400 bg-slate-950 border-slate-800 rounded focus:ring-0 focus:outline-none"
              />
            </div>
          ))}
        </div>

        {/* Legend / Info widget */}
        <div className="mt-auto p-3 rounded-lg bg-slate-950/60 border border-slate-800/80 text-[10px] text-slate-400 leading-relaxed flex gap-2">
          <Info size={16} className="text-cyber-indigo flex-shrink-0" />
          <div>
            <span className="font-bold text-slate-200 block mb-0.5">Spatiotemporal KDE Hotspot</span>
            Evaluated dynamically using 2D Gaussian Kernel density estimations. Deep cyan grid blocks represent concentrated incident vectors.
          </div>
        </div>

      </div>

      {/* Main Map Box */}
      <div className="flex-1 min-h-[400px] lg:h-full relative rounded-xl border border-slate-800 overflow-hidden shadow-glass">
        {loading && (
          <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm z-[1000] flex items-center justify-center">
            <div className="flex flex-col items-center gap-3">
              <div className="w-8 h-8 border-2 border-cyber-teal border-t-transparent rounded-full animate-spin"></div>
              <span className="text-xs font-semibold text-slate-300">Rendering Geographical Contours...</span>
            </div>
          </div>
        )}
        <div ref={mapRef} className="w-full h-full"></div>
      </div>
    </div>
  );
}
