import React from 'react';
import { Play, Pause, RotateCcw } from 'lucide-react';
import './components.css';

export default function SimulationControls({ isPlaying, onPlayPause, onReset }) {
  return (
    <div className="glass-panel controls-container">
      <div className="controls-info">
        <h3>Simulation Engine</h3>
        <p>Control the shipment tracking simulation</p>
      </div>
      
      <div className="controls-buttons">
        <button 
          className={`btn ${isPlaying ? 'btn-secondary' : 'btn-primary'}`}
          onClick={onPlayPause}
        >
          {isPlaying ? (
            <><Pause size={18} /> Pause Simulation</>
          ) : (
            <><Play size={18} /> Start Simulation</>
          )}
        </button>
        
        <button className="btn btn-secondary" onClick={onReset}>
          <RotateCcw size={18} /> Reset
        </button>
      </div>
    </div>
  );
}
