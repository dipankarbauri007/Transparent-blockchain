import React, { useState, useEffect, useCallback } from 'react';
import MapTracker from './components/MapTracker';
import WalletDashboard from './components/WalletDashboard';
import TransactionLedger from './components/TransactionLedger';
import SimulationControls from './components/SimulationControls';
import { generateKeypair, shortenHash, config as stellarConfig } from './services/stellarService';
import './App.css';

// Generate a real Stellar-format transaction hash using the Stellar SDK
const generateTxHash = () => {
  const { publicKey } = generateKeypair();
  return shortenHash(publicKey, 8, 8);
};

// Config for simulation
const CHECKPOINTS = [
  { id: 'SZX', name: 'Shenzhen (Origin)' },
  { id: 'SIN', name: 'Singapore (Port)' },
  { id: 'LAX', name: 'Los Angeles (Port)' },
  { id: 'ORD', name: 'Chicago (Destination)' }
];
const PAYMENT_PER_STOP = 500;
const INITIAL_BALANCES = {
  shipper: 15000,
  escrow: 2000,
  carrier: 3500
};

function App() {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentStopIndex, setCurrentStopIndex] = useState(0);
  const [progressToNext, setProgressToNext] = useState(0);
  
  const [balances, setBalances] = useState(INITIAL_BALANCES);
  const [events, setEvents] = useState([]);

  const executeSmartContractPayment = useCallback((checkpointId) => {
    // Escrow releases funds to carrier
    setBalances(prev => ({
      ...prev,
      escrow: prev.escrow - PAYMENT_PER_STOP,
      carrier: prev.carrier + PAYMENT_PER_STOP
    }));

    // Log the transaction
    const newEvent = {
      time: new Date().toLocaleTimeString(),
      checkpoint: checkpointId,
      action: 'Smart Contract Escrow Release => Carrier',
      txHash: generateTxHash(),
      amount: PAYMENT_PER_STOP
    };

    setEvents(prev => [newEvent, ...prev]);
  }, []);

  const handleCheckpointReached = useCallback((newIndex) => {
    setCurrentStopIndex(newIndex);
    
    // Stop simulation if we finished
    if (newIndex >= CHECKPOINTS.length - 1) {
      setIsPlaying(false);
      setProgressToNext(100); // Max out the last progress bar specifically
    }

    // Trigger Payment
    executeSmartContractPayment(CHECKPOINTS[newIndex].id);
  }, [executeSmartContractPayment]);

  // Simulation Logic
  useEffect(() => {
    let animationFrame;
    
    const animate = () => {
      if (isPlaying && currentStopIndex < CHECKPOINTS.length - 1) {
        setProgressToNext(prev => {
          if (prev >= 100) {
            // Reached next stop!
            handleCheckpointReached(currentStopIndex + 1);
            return 0; // Reset progress for next leg
          }
          return prev + 1.5; // Controls the speed of transit
        });
      }
      if (isPlaying) {
        animationFrame = requestAnimationFrame(animate);
      }
    };

    if (isPlaying) {
      animationFrame = requestAnimationFrame(animate);
    }

    return () => cancelAnimationFrame(animationFrame);
  }, [isPlaying, currentStopIndex, handleCheckpointReached]);

  // Handlers
  const togglePlay = () => {
    if (currentStopIndex >= CHECKPOINTS.length - 1) return; // Finished
    setIsPlaying(!isPlaying);
  };

  const resetSimulation = () => {
    setIsPlaying(false);
    setCurrentStopIndex(0);
    setProgressToNext(0);
    setBalances(INITIAL_BALANCES);
    setEvents([]);
  };

  return (
    <div className="app-container">
      <header className="app-header">
        <div className="logo-container">
          <div className="logo-icon glass-panel"></div>
          <h1>Transparent Payment Tracker</h1>
        </div>
        <div className="network-status">
          <div className="pulse-dot"></div> Stellar {stellarConfig.network}
        </div>
      </header>

      <main className="app-content">
        <SimulationControls 
          isPlaying={isPlaying} 
          onPlayPause={togglePlay} 
          onReset={resetSimulation} 
        />
        
        <MapTracker 
          currentStopIndex={currentStopIndex} 
          progressToNext={progressToNext} 
        />
        
        <WalletDashboard balances={balances} />
        
        <TransactionLedger events={events} />
      </main>
    </div>
  );
}

export default App;
