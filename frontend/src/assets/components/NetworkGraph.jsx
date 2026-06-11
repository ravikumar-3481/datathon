import React, { useState, useEffect, useRef } from 'react';
import { Network } from 'vis-network/standalone';
import { Search, Network as NetIcon, User, MapPin, FileText, Activity } from 'lucide-react';

export default function NetworkGraph({ apiBase }) {
  const containerRef = useRef(null);
  const networkRef = useRef(null);

  // States
  const [suspects, setSuspects] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSuspectId, setSelectedSuspectId] = useState("");
  const [selectedNodeInfo, setSelectedNodeInfo] = useState(null);
  const [loading, setLoading] = useState(false);

  // Fetch suspects for selection dropdown
  useEffect(() => {
    async function loadSuspects() {
      try {
        const res = await fetch(`${apiBase}/offenders`);
        const data = await res.json();
        setSuspects(data);
      } catch (err) {
        console.error("Failed to load suspects list:", err);
      }
    }
    loadSuspects();
  }, [apiBase]);

  // Load Network Graph Data
  useEffect(() => {
    if (!containerRef.current) return;
    
    async function drawGraph() {
      setLoading(true);
      try {
        let url = `${apiBase}/network/full`;
        if (selectedSuspectId) {
          url = `${apiBase}/network/suspect/${selectedSuspectId}`;
        }
        
        const res = await fetch(url);
        const graphData = await res.json();
        
        // Setup vis-network node structure
        const formattedNodes = graphData.nodes.map(node => {
          let shape = 'dot';
          let borderW = 1;
          
          if (node.group === 'incidents') {
            shape = 'diamond';
          } else if (node.group === 'locations') {
            shape = 'square';
          } else if (node.group === 'suspects') {
            shape = 'dot';
            borderW = 2;
          }
          
          return {
            ...node,
            shape: shape,
            borderWidth: borderW,
            font: {
              color: '#f3f4f6',
              size: 11,
              face: 'Outfit'
            },
            shadow: {
              enabled: true,
              color: 'rgba(0,0,0,0.5)',
              size: 5
            }
          };
        });

        // Setup vis-network edges
        const formattedEdges = graphData.edges.map(edge => {
          return {
            ...edge,
            font: {
              color: '#94a3b8',
              size: 9,
              face: 'Outfit',
              strokeWidth: 0,
              align: 'middle'
            },
            width: edge.value ? Math.min(edge.value, 4) : 1,
            arrows: {
              to: { enabled: false }
            }
          };
        });

        const data = {
          nodes: formattedNodes,
          edges: formattedEdges
        };

        const options = {
          physics: {
            solver: 'forceAtlas2Based',
            forceAtlas2Based: {
              gravitationalConstant: -38,
              centralGravity: 0.015,
              springLength: 90,
              springConstant: 0.07
            },
            stabilization: {
              iterations: 120,
              updateInterval: 25
            }
          },
          interaction: {
            hover: true,
            tooltipDelay: 200,
            navigationButtons: false
          },
          groups: {
            suspects: { color: { background: '#3b82f6', border: '#1d4ed8' } },
            incidents: { color: { background: '#eab308', border: '#a16207' } },
            locations: { color: { background: '#10b981', border: '#047857' } }
          }
        };

        if (networkRef.current) {
          networkRef.current.destroy();
        }

        // Render network graph
        networkRef.current = new Network(containerRef.current, data, options);

        // Click interaction: show selected node detail cards
        networkRef.current.on("click", (params) => {
          if (params.nodes && params.nodes.length > 0) {
            const clickedNodeId = params.nodes[0];
            const originalNode = graphData.nodes.find(n => n.id === clickedNodeId);
            
            if (originalNode) {
              setSelectedNodeInfo({
                id: clickedNodeId,
                label: originalNode.label,
                title: originalNode.title,
                group: originalNode.group,
                color: originalNode.color
              });
            }
          } else {
            setSelectedNodeInfo(null);
          }
        });

      } catch (err) {
        console.error("Failed to build link network chart:", err);
      } finally {
        setLoading(false);
      }
    }

    drawGraph();

    return () => {
      if (networkRef.current) {
        networkRef.current.destroy();
        networkRef.current = null;
      }
    };
  }, [selectedSuspectId, apiBase]);

  const filteredSuspects = suspects.filter(s =>
    s.full_name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="flex flex-col lg:flex-row gap-4 h-full relative pb-4">
      
      {/* Left Sidebar Control Panel */}
      <div className="lg:w-80 flex flex-col gap-4 bg-slate-900/60 backdrop-blur-md p-4 rounded-xl border border-slate-800 z-10">
        
        {/* Network focus lookup */}
        <div>
          <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider block mb-1">
            Network Focus
          </label>
          <div className="relative">
            <span className="absolute inset-y-0 left-0 pl-2.5 flex items-center pointer-events-none text-slate-500">
              <Search size={14} />
            </span>
            <input 
              type="text" 
              placeholder="Search suspects name..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 text-slate-200 rounded-lg pl-8 pr-3 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-cyber-teal placeholder-slate-600"
            />
          </div>
        </div>

        {/* Dynamic selector list */}
        <div className="flex-1 overflow-y-auto space-y-1 pr-1 border border-slate-800/40 rounded-lg p-2 bg-slate-950/40 max-h-48 lg:max-h-none">
          <button
            onClick={() => setSelectedSuspectId("")}
            className={`w-full text-left px-2 py-1.5 rounded text-xs transition font-semibold flex items-center gap-2 ${
              selectedSuspectId === "" 
                ? 'bg-gradient-to-r from-cyan-500/20 to-blue-500/20 text-cyber-teal border border-cyan-500/30' 
                : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200'
            }`}
          >
            <NetIcon size={14} />
            Full Statewide Network
          </button>
          
          {filteredSuspects.map((s) => (
            <button
              key={s.id}
              onClick={() => setSelectedSuspectId(s.id)}
              className={`w-full text-left px-2 py-1.5 rounded text-xs transition flex items-center justify-between ${
                selectedSuspectId === s.id 
                  ? 'bg-gradient-to-r from-cyan-500/20 to-blue-500/20 text-cyber-teal border border-cyan-500/30 font-semibold' 
                  : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200'
              }`}
            >
              <span className="truncate pr-1">{s.full_name}</span>
              <span className={`text-[10px] px-1.5 py-0.5 rounded-full uppercase font-extrabold ${
                s.demographics.risk_rating === 'High' 
                  ? 'bg-red-500/20 text-red-400' 
                  : s.demographics.risk_rating === 'Medium' 
                    ? 'bg-amber-500/20 text-amber-400' 
                    : 'bg-cyan-500/20 text-cyan-400'
              }`}>
                {s.demographics.risk_rating}
              </span>
            </button>
          ))}
        </div>

        {/* Selected suspect summary */}
        {selectedNodeInfo && (
          <div className="p-3.5 rounded-lg bg-slate-950/80 border border-slate-800 space-y-2 mt-auto animate-fade-in">
            <h5 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5 pb-1 border-b border-slate-800/80">
              {selectedNodeInfo.group === 'suspects' && <User size={14} className="text-cyber-teal" />}
              {selectedNodeInfo.group === 'incidents' && <FileText size={14} className="text-amber-400" />}
              {selectedNodeInfo.group === 'locations' && <MapPin size={14} className="text-emerald-400" />}
              Entity Insights
            </h5>
            
            <div className="text-xs space-y-1.5 text-slate-300">
              <p className="text-sm font-bold text-slate-100">{selectedNodeInfo.label}</p>
              
              {/* Parse detailed formatted tooltip */}
              <div 
                className="text-[11px] text-slate-400 leading-relaxed space-y-1"
                dangerouslySetInnerHTML={{ __html: selectedNodeInfo.title }}
              />
            </div>
          </div>
        )}

      </div>

      {/* Interactive Network Graph Canvas */}
      <div className="flex-1 min-h-[400px] lg:h-full relative rounded-xl border border-slate-800 bg-slate-950 overflow-hidden shadow-glass">
        {loading && (
          <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm z-50 flex items-center justify-center">
            <div className="flex flex-col items-center gap-3">
              <div className="w-8 h-8 border-2 border-cyber-teal border-t-transparent rounded-full animate-spin"></div>
              <span className="text-xs font-semibold text-slate-300">Resolving Adjacency Network Graph...</span>
            </div>
          </div>
        )}
        
        {/* Node Group Quick Legends */}
        <div className="absolute top-4 right-4 bg-slate-900/80 border border-slate-800 rounded-lg p-2 z-10 flex gap-4 text-[10px] font-bold text-slate-400">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-500"></span> Suspects
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 bg-yellow-500 transform rotate-45"></span> Incidents
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 bg-emerald-500"></span> Station Locations
          </span>
        </div>

        <div ref={containerRef} className="w-full h-full"></div>
      </div>
    </div>
  );
}
