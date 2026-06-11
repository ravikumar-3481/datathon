import React, { useState, useEffect } from 'react';
import { ShieldAlert, AlertTriangle, MessageSquare, ListCollapse, MapPin, Calendar, Terminal } from 'lucide-react';

export default function RiskAlerts({ apiBase }) {
  const [alerts, setAlerts] = useState([]);
  const [clusters, setClusters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeClusterId, setActiveClusterId] = useState(null);

  useEffect(() => {
    async function loadAlerts() {
      setLoading(true);
      try {
        const [alertRes, clusterRes] = await Promise.all([
          fetch(`${apiBase}/analytics/alerts`),
          fetch(`${apiBase}/analytics/mo-clusters`)
        ]);
        const alertData = await alertRes.json();
        const clusterData = await clusterRes.json();

        setAlerts(alertData);
        setClusters(clusterData);
      } catch (err) {
        console.error("Failed to load anomalies details:", err);
      } finally {
        setLoading(false);
      }
    }
    loadAlerts();
  }, [apiBase]);

  const activeCluster = clusters.find(c => c.cluster_id === activeClusterId);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 h-full overflow-y-auto pr-2 pb-10">
      
      {/* Left Column: Pulsing Trend Alert Ledger */}
      <div className="glass-panel p-5 rounded-xl border border-slate-800 flex flex-col gap-4">
        <h4 className="text-lg font-bold text-slate-100 flex items-center gap-2 border-b border-slate-800 pb-3">
          <ShieldAlert className="text-cyber-neonRed animate-pulse" size={22} />
          Spatio-Temporal Z-Score Baselines
        </h4>

        {loading ? (
          <div className="flex-1 flex items-center justify-center text-slate-500 py-20">Computing trend indices...</div>
        ) : (
          <div className="space-y-4 flex-1">
            {alerts.map((alert, idx) => (
              <div 
                key={idx}
                className={`p-4 rounded-xl border flex flex-col gap-2 transition duration-200 hover:scale-[1.01] ${
                  alert.is_anomaly 
                    ? 'bg-red-500/10 border-red-500/35 shadow-[0_0_15px_rgba(239,68,68,0.1)]' 
                    : 'bg-slate-900/40 border-slate-800/80'
                }`}
              >
                <div className="flex justify-between items-center">
                  <span className="font-extrabold uppercase tracking-widest text-slate-100 text-sm">{alert.category}</span>
                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold tracking-wider ${
                    alert.severity === 'High' 
                      ? 'bg-red-500/25 text-red-400 animate-pulse-fast' 
                      : alert.severity === 'Medium' 
                        ? 'bg-amber-500/20 text-amber-400' 
                        : 'bg-slate-800 text-slate-400'
                  }`}>
                    {alert.severity === 'High' ? 'CRITICAL SHIFT' : `${alert.severity} Risk`}
                  </span>
                </div>
                
                <p className="text-xs text-slate-400 leading-relaxed">{alert.message}</p>
                
                <div className="grid grid-cols-3 gap-2 mt-2 pt-2 border-t border-slate-800/40 text-[10px] text-slate-500 uppercase font-semibold">
                  <div>
                    <span className="block text-slate-600">This Week</span>
                    <span className="text-slate-300 text-xs font-bold">{alert.current_week_count} cases</span>
                  </div>
                  <div>
                    <span className="block text-slate-600">Hist. Mean</span>
                    <span className="text-slate-300 text-xs font-bold">{alert.historical_weekly_mean} cases</span>
                  </div>
                  <div>
                    <span className="block text-slate-600">Z-Score Deviation</span>
                    <span className={`text-xs font-extrabold ${alert.is_anomaly ? 'text-red-400' : 'text-slate-400'}`}>
                      {alert.z_score > 0 ? `+${alert.z_score}` : alert.z_score}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Right Column: MO Cross-Jurisdictional Clusters */}
      <div className="glass-panel p-5 rounded-xl border border-slate-800 flex flex-col gap-4">
        <h4 className="text-lg font-bold text-slate-100 flex items-center gap-2 border-b border-slate-800 pb-3">
          <Terminal className="text-cyber-indigo" size={22} />
          Modus Operandi Semantic Links
        </h4>

        {loading ? (
          <div className="flex-1 flex items-center justify-center text-slate-500 py-20">Parsing unstructured ledgers...</div>
        ) : clusters.length === 0 ? (
          <div className="flex-1 flex items-center justify-center text-slate-500 py-20">No cross-station MO similarities detected</div>
        ) : (
          <div className="space-y-4 flex-1 overflow-y-auto">
            {clusters.map((cluster) => (
              <div 
                key={cluster.cluster_id}
                onClick={() => setActiveClusterId(cluster.cluster_id === activeClusterId ? null : cluster.cluster_id)}
                className={`p-4 rounded-xl border cursor-pointer transition duration-150 ${
                  activeClusterId === cluster.cluster_id
                    ? 'border-cyan-500/50 bg-cyan-500/5 shadow-neon-teal'
                    : 'border-slate-800/80 bg-slate-900/20 hover:border-slate-700 hover:bg-slate-900/40'
                }`}
              >
                <div className="flex justify-between items-center mb-2">
                  <span className="text-xs font-extrabold text-cyber-teal bg-cyan-950/40 px-2 py-0.5 rounded border border-cyan-800/30 uppercase tracking-wider">
                    MO Group: #{cluster.cluster_id}
                  </span>
                  <span className="text-xs text-slate-400 font-bold">{cluster.cases_count} Matched Cases</span>
                </div>

                <div className="flex flex-wrap gap-1.5 mb-3">
                  {cluster.keywords.map((word, wIdx) => (
                    <span key={wIdx} className="text-[10px] px-2 py-0.5 rounded-full bg-slate-950 border border-slate-800 text-slate-300 font-semibold lowercase">
                      #{word}
                    </span>
                  ))}
                </div>

                <p className="text-xs text-slate-400 italic line-clamp-2">"{cluster.representative_mo}"</p>

                {/* Dropdown matched cases list inside cluster */}
                {activeClusterId === cluster.cluster_id && activeCluster && (
                  <div className="mt-4 pt-3 border-t border-slate-800 space-y-2.5 animate-slide-down">
                    <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Linked Case Details</p>
                    {activeCluster.incidents.map((inc) => (
                      <div key={inc.id} className="p-2.5 rounded bg-slate-950/60 border border-slate-800/80 space-y-1.5">
                        <div className="flex justify-between items-center text-[10px]">
                          <span className="font-bold text-cyber-teal">{inc.fir_number}</span>
                          <span className="text-slate-500 flex items-center gap-1">
                            <MapPin size={10} />
                            {inc.station_id.replace('_', ' ')}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-300">"{inc.mo_text}"</p>
                        <div className="flex justify-between items-center text-[9px] text-slate-500">
                          <span className="uppercase">{inc.crime_category}</span>
                          <span className="flex items-center gap-1">
                            <Calendar size={10} />
                            {new Date(inc.timestamp).toLocaleDateString()}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

    </div>
  );
}
