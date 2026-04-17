import React from 'react';
import { MapPin, Navigation } from 'lucide-react';
import './components.css';

const LOGISTICS_ROUTE = [
  { id: 'SZX', name: 'Shenzhen', type: 'Origin' },
  { id: 'SIN', name: 'Singapore', type: 'Port' },
  { id: 'LAX', name: 'Los Angeles', type: 'Port' },
  { id: 'ORD', name: 'Chicago', type: 'Destination' },
];

export default function MapTracker({ currentStopIndex, progressToNext }) {
  return (
    <div className="glass-panel map-tracker-container">
      <div className="flex-header">
        <h2>Live Transit Map</h2>
        <span className="status-badge">
          <Navigation size={14} className="animate-spin-slow" /> Tracking Active
        </span>
      </div>
      
      <div className="route-timeline">
        {LOGISTICS_ROUTE.map((stop, index) => {
          const isPast = index < currentStopIndex;
          const isCurrent = index === currentStopIndex;
          
          return (
            <div key={stop.id} className={`route-stop ${isPast ? 'completed' : ''} ${isCurrent ? 'active' : ''}`}>
              <div className="stop-marker-container">
                <div className={`stop-marker ${isPast ? 'bg-success' : isCurrent ? 'bg-accent animate-pulse-glow' : 'bg-idle'}`}>
                  {isCurrent && <MapPin size={12} color="white" />}
                </div>
                {index < LOGISTICS_ROUTE.length - 1 && (
                  <div className="stop-path">
                    <div 
                      className="stop-path-progress" 
                      style={{ 
                        width: isPast ? '100%' : isCurrent ? `${progressToNext}%` : '0%' 
                      }} 
                    />
                  </div>
                )}
              </div>
              <div className="stop-info">
                <h4>{stop.id}</h4>
                <p>{stop.name}</p>
                <span className="stop-type">{stop.type}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
