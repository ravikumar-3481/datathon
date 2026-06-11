import React, { useState, useEffect } from 'react';
import { Shield, LayoutDashboard, Map, Network, Bell, Users, History } from 'lucide-react';
import DashboardHome from './components/DashboardHome';
import MapDashboard from './components/MapDashboard';
import NetworkGraph from './components/NetworkGraph';
import RiskAlerts from './components/RiskAlerts';
import OffenderProfiles from './components/OffenderProfiles';
import AuditTrails from './components/AuditTrails';

export default function App() {
  const [tab, setTab] = useState("home");
  const [alertCount, setAlertCount] = useState(0);

  // Backend API URL (proxy config will route /api to http://127.0.0.1:8000/api/v1)
  const apiBase = "http://127.0.0.1:8000/api/v1";

  // Load alert badges
  useEffect(() => {
    async function loadAlertCount() {
      try {
        const res = await fetch(`${apiBase}/analytics/alerts`);
        const data = await res.json();
        const anomalies = data.filter(a => a.is_anomaly).length;
        setAlertCount(anomalies);
      } catch (err) {
        console.error("Failed to load alerts count:", err);
      }
    }
    loadAlertCount();
    // Poll alerts every 2 minutes
    const interval = setInterval(loadAlertCount, 120000);
    return () => clearInterval(interval);
  }, []);

  const menuItems = [
    { id: "home", label: "Intelligence Dashboard", icon: LayoutDashboard },
    { id: "map", label: "Spatiotemporal Hotspots", icon: Map },
    { id: "network", label: "Criminological Networks", icon: Network },
    { 
      id: "alerts", 
      label: "Emerging Risk Trends", 
      icon: Bell, 
      badge: alertCount > 0 ? `${alertCount} spikes` : null,
      badgeColor: "bg-red-500 text-white animate-pulse" 
    },
    { id: "offenders", label: "Offender Dossier", icon: Users },
    { id: "audit", label: "Compliance Audit Trail", icon: History }
  ];

  return (
    <div className="flex h-screen bg-[#070b13] text-slate-100 overflow-hidden">
      
      {/* Sidebar Navigation */}
      <aside className="w-72 bg-[#090d16] border-r border-slate-900 flex flex-col justify-between p-5 z-20">
        
        <div className="space-y-8">
          {/* Logo Brand */}
          <div className="flex items-center gap-3 select-none">
            <div className="p-2.5 bg-gradient-to-br from-[#00f2fe] to-[#4facfe] rounded-xl text-slate-950 font-bold shadow-neon-teal">
              <Shield size={22} className="stroke-[2.5]" />
            </div>
            <div>
              <h1 className="text-sm font-extrabold tracking-wider leading-none text-slate-100 uppercase">
                Karnataka Police
              </h1>
              <span className="text-[10px] text-cyber-teal font-extrabold tracking-widest uppercase">
                Intelligence Platform
              </span>
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="space-y-1.5">
            {menuItems.map((item) => {
              const Icon = item.icon;
              const isActive = tab === item.id;
              
              return (
                <button
                  key={item.id}
                  onClick={() => setTab(item.id)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold tracking-wide border transition duration-150 ${
                    isActive 
                      ? 'bg-gradient-to-r from-cyan-500/10 to-blue-500/10 text-cyber-teal border-cyan-500/20 shadow-glass' 
                      : 'text-slate-400 hover:text-slate-200 border-transparent hover:bg-slate-900/40'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon size={16} className={isActive ? 'text-cyber-teal' : 'text-slate-400'} />
                    {item.label}
                  </span>
                  
                  {item.badge && (
                    <span className={`px-2 py-0.5 rounded-full text-[9px] font-extrabold tracking-widest uppercase ${item.badgeColor}`}>
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* User Persona Profile Footer */}
        <div className="p-3 bg-slate-900/30 rounded-xl border border-slate-800/40 flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-xs font-bold text-cyber-teal uppercase">
            IO
          </div>
          <div>
            <p className="text-xs font-bold text-slate-350">Inspector M. Gowda</p>
            <span className="text-[9px] text-slate-500 uppercase tracking-widest font-extrabold">
              District Commander (Bengaluru)
            </span>
          </div>
        </div>

      </aside>

      {/* Main Content Pane */}
      <main className="flex-1 flex flex-col min-w-0 bg-[#070b13] relative">
        
        {/* Top Operational Bar */}
        <header className="h-16 border-b border-slate-900 bg-[#090d16]/30 px-6 flex items-center justify-between z-15">
          <div>
            <h2 className="text-sm font-extrabold text-slate-300 uppercase tracking-widest">
              {menuItems.find(m => m.id === tab)?.label}
            </h2>
            <p className="text-[10px] text-slate-500">
              State Crime Records Bureau (SCRB) • Live Operations Stream
            </p>
          </div>

          <div className="flex items-center gap-4 text-xs font-semibold text-slate-400">
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              SECURE CONFLICT ENGAGEMENT LIVE
            </span>
          </div>
        </header>

        {/* View Frame */}
        <section className="flex-1 p-6 overflow-hidden">
          {tab === "home" && <DashboardHome setTab={setTab} apiBase={apiBase} />}
          {tab === "map" && <MapDashboard apiBase={apiBase} />}
          {tab === "network" && <NetworkGraph apiBase={apiBase} />}
          {tab === "alerts" && <RiskAlerts apiBase={apiBase} />}
          {tab === "offenders" && <OffenderProfiles apiBase={apiBase} />}
          {tab === "audit" && <AuditTrails apiBase={apiBase} />}
        </section>

      </main>
    </div>
  );
}
