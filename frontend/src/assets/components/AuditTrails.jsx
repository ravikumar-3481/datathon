import React, { useState, useEffect } from 'react';
import { History, Shield, Clock, Terminal } from 'lucide-react';

export default function AuditTrails({ apiBase }) {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${apiBase}/audit-logs?limit=50`);
      const data = await res.json();
      setLogs(data);
    } catch (err) {
      console.error("Failed to load audit records:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [apiBase]);

  return (
    <div className="glass-panel p-6 rounded-xl border border-slate-800 h-full flex flex-col gap-4 overflow-hidden pb-4">
      
      {/* Header */}
      <div className="flex justify-between items-center border-b border-slate-800 pb-3">
        <h4 className="text-lg font-bold text-slate-100 flex items-center gap-2">
          <Shield className="text-emerald-500" size={22} />
          Official Operations Compliance Audit Ledger
        </h4>
        <button 
          onClick={fetchLogs}
          className="px-3 py-1 bg-slate-900 border border-slate-800 text-[11px] text-slate-300 rounded hover:bg-slate-800 transition"
        >
          Refresh Logs
        </button>
      </div>

      {/* Audit Log Table */}
      <div className="flex-1 overflow-y-auto">
        {loading ? (
          <div className="h-full flex items-center justify-center text-slate-500">Retrieving compliance catalog...</div>
        ) : logs.length === 0 ? (
          <div className="h-full flex items-center justify-center text-slate-500">No operational audit records captured</div>
        ) : (
          <div className="min-w-full inline-block align-middle">
            <div className="overflow-hidden border border-slate-800 rounded-lg bg-slate-950/20">
              <table className="min-w-full divide-y divide-slate-800 text-left text-xs">
                <thead className="bg-slate-950/80 text-slate-400 uppercase tracking-widest text-[10px]">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-semibold">Event ID</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Operator ID</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Operation Action</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Audit Parameters / Queries</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-slate-300 font-mono">
                  {logs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-900/40 transition">
                      <td className="px-4 py-3 text-slate-500 font-bold">#AUD-{10000 + log.id}</td>
                      <td className="px-4 py-3 text-emerald-400 font-bold">{log.user_id}</td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          log.action_taken.includes('lookup') 
                            ? 'bg-amber-500/10 text-amber-400 border border-amber-500/25' 
                            : log.action_taken.includes('risk') 
                              ? 'bg-red-500/10 text-red-400 border border-red-500/25' 
                              : 'bg-cyan-500/10 text-cyber-teal border border-cyan-500/25'
                        }`}>
                          {log.action_taken}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-400 truncate max-w-sm" title={log.query_string}>
                        {log.query_string}
                      </td>
                      <td className="px-4 py-3 text-slate-500 flex items-center gap-1">
                        <Clock size={11} />
                        {new Date(log.timestamp).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

    </div>
  );
}
