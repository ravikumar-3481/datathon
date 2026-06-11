import React, { useState, useEffect } from 'react';
import { Search, Fingerprint, ShieldAlert, User, MapPin, Landmark, Award } from 'lucide-react';

export default function OffenderProfiles({ apiBase }) {
  const [suspects, setSuspects] = useState([]);
  const [search, setSearch] = useState("");
  const [selectedSuspect, setSelectedSuspect] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    async function loadSuspects() {
      setLoading(true);
      try {
        const queryStr = search ? `?search=${search}` : '';
        const res = await fetch(`${apiBase}/offenders${queryStr}`);
        const data = await res.json();
        setSuspects(data);
        
        // Auto-select first suspect if none active and suspects exist
        if (data.length > 0 && !selectedSuspect) {
          setSelectedSuspect(data[0]);
        }
      } catch (err) {
        console.error("Failed to load suspects ledger:", err);
      } finally {
        setLoading(false);
      }
    }

    // Debounced search
    const delayDebounce = setTimeout(() => {
      loadSuspects();
    }, 300);

    return () => clearTimeout(delayDebounce);
  }, [search, apiBase]);

  const handleSelectSuspect = async (suspect) => {
    setSelectedSuspect(suspect);
    
    // Log Aadhaar / suspect lookup in the audit database trail
    try {
      await fetch(`${apiBase}/audit-logs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query_string: `Aadhaar lookup / Profile detail check on suspect: ${suspect.full_name}`,
          action_taken: 'user_aadhaar_lookup',
          user_id: 'officer_1044'
        })
      });
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="flex flex-col lg:flex-row gap-6 h-full overflow-hidden pb-4">
      
      {/* Left List Pane */}
      <div className="lg:w-96 flex flex-col gap-4 bg-slate-900/60 backdrop-blur-md p-4 rounded-xl border border-slate-800 h-full">
        <div>
          <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider block mb-1">
            Suspect Directory Lookup
          </label>
          <div className="relative">
            <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
              <Search size={14} />
            </span>
            <input 
              type="text" 
              placeholder="Search by name, Aadhaar, native..." 
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 text-slate-200 rounded-lg pl-9 pr-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-cyber-teal placeholder-slate-600"
            />
          </div>
        </div>

        {/* List of Suspects */}
        <div className="flex-1 overflow-y-auto space-y-2 pr-1">
          {loading ? (
            <div className="text-center py-10 text-slate-500 text-sm">Searching records...</div>
          ) : suspects.length === 0 ? (
            <div className="text-center py-10 text-slate-500 text-sm">No profiles found</div>
          ) : (
            suspects.map((s) => (
              <div 
                key={s.id}
                onClick={() => handleSelectSuspect(s)}
                className={`p-3 rounded-lg border cursor-pointer transition flex items-center justify-between ${
                  selectedSuspect?.id === s.id
                    ? 'border-cyan-500/50 bg-cyan-500/5 shadow-sm'
                    : 'border-slate-800/80 bg-slate-950/20 hover:border-slate-700 hover:bg-slate-950/40'
                }`}
              >
                <div className="space-y-1">
                  <p className="text-xs font-extrabold text-slate-200">{s.full_name}</p>
                  <p className="text-[10px] text-slate-500 flex items-center gap-1">
                    <MapPin size={10} />
                    {s.demographics.native_district}
                  </p>
                </div>

                <span className={`text-[10px] px-2 py-0.5 rounded-full uppercase font-extrabold ${
                  s.demographics.risk_rating === 'High' 
                    ? 'bg-red-500/20 text-red-400' 
                    : s.demographics.risk_rating === 'Medium' 
                      ? 'bg-amber-500/20 text-amber-400' 
                      : 'bg-cyan-500/20 text-cyan-400'
                }`}>
                  {s.demographics.risk_rating}
                </span>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Right Detail Pane */}
      <div className="flex-1 bg-slate-900/60 backdrop-blur-md p-6 rounded-xl border border-slate-800 h-full overflow-y-auto">
        {selectedSuspect ? (
          <div className="space-y-6">
            
            {/* Dossier Header */}
            <div className="flex justify-between items-start border-b border-slate-800 pb-4">
              <div className="flex items-center gap-4">
                <div className="p-4 bg-slate-950 rounded-xl border border-slate-850 text-cyber-indigo">
                  <User size={36} />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-100">{selectedSuspect.full_name}</h3>
                  <p className="text-xs text-slate-400 flex items-center gap-1 mt-0.5">
                    <MapPin size={12} className="text-cyber-teal" />
                    Resident of {selectedSuspect.demographics.native_district}, Karnataka
                  </p>
                </div>
              </div>

              <div className="flex flex-col items-end gap-1.5">
                <span className={`px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider ${
                  selectedSuspect.demographics.risk_rating === 'High' 
                    ? 'bg-red-500/20 text-red-400 border border-red-500/30' 
                    : selectedSuspect.demographics.risk_rating === 'Medium' 
                      ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30' 
                      : 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/30'
                }`}>
                  {selectedSuspect.demographics.risk_rating} Risk Dossier
                </span>
                <span className="text-[10px] text-slate-500">ID: {selectedSuspect.id.slice(0,8)}</span>
              </div>
            </div>

            {/* Grid Stats */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-slate-950 p-4 rounded-lg border border-slate-850 space-y-1">
                <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">Arrest Count</span>
                <span className="text-xl font-bold text-slate-200">{selectedSuspect.demographics.arrest_record_count} Cases</span>
              </div>
              <div className="bg-slate-950 p-4 rounded-lg border border-slate-850 space-y-1">
                <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">Demographics</span>
                <span className="text-xl font-bold text-slate-200">{selectedSuspect.demographics.age} Yrs / {selectedSuspect.demographics.gender}</span>
              </div>
              <div className="bg-slate-950 p-4 rounded-lg border border-slate-850 space-y-1">
                <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">Aadhaar Status</span>
                <span className="text-xs font-bold text-emerald-400 flex items-center gap-1.5 mt-1">
                  <Landmark size={14} /> Verified Hash Match
                </span>
              </div>
            </div>

            {/* Details Section */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-slate-800/60">
              
              {/* Personal Credentials */}
              <div className="space-y-4">
                <h4 className="text-xs font-extrabold text-slate-400 uppercase tracking-widest flex items-center gap-2">
                  <Award size={14} className="text-cyber-teal" /> Personal Security Credentials
                </h4>
                <div className="bg-slate-950/80 border border-slate-850 rounded-lg p-3 space-y-2 text-xs">
                  <div>
                    <span className="text-slate-500 block">Aadhaar Vault Signature (SHA-256)</span>
                    <code className="text-[10px] text-slate-300 break-all">{selectedSuspect.aadhaar_hash}</code>
                  </div>
                </div>
              </div>

              {/* Fingerprint Vector */}
              <div className="space-y-4">
                <h4 className="text-xs font-extrabold text-slate-400 uppercase tracking-widest flex items-center gap-2">
                  <Fingerprint size={14} className="text-cyber-indigo" /> Minutiae Fingerprint Feature Map
                </h4>
                
                <div className="bg-slate-950/80 border border-slate-850 rounded-lg p-3 space-y-2">
                  <span className="text-[10px] text-slate-500 block">Vector Embedding Sample (128 Dimensions)</span>
                  {selectedSuspect.fingerprint_vector_sample && selectedSuspect.fingerprint_vector_sample.length > 0 ? (
                    <div className="grid grid-cols-5 gap-1 pt-1">
                      {selectedSuspect.fingerprint_vector_sample.map((val, idx) => (
                        <div key={idx} className="bg-slate-900 border border-slate-800 text-[10px] text-cyan-400 font-mono py-1 rounded text-center">
                          {val > 0 ? `+${val.toFixed(2)}` : val.toFixed(2)}
                        </div>
                      ))}
                      <div className="col-span-5 text-center text-[9px] text-slate-500 font-bold pt-1 uppercase">
                        +123 additional features hidden
                      </div>
                    </div>
                  ) : (
                    <span className="text-xs text-slate-600">Vector map unindexed</span>
                  )}
                </div>
              </div>

            </div>

          </div>
        ) : (
          <div className="h-full flex items-center justify-center text-slate-500">
            Select a suspect profile to display official criminal records dossier
          </div>
        )}
      </div>

    </div>
  );
}
