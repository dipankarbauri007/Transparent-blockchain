import React from 'react';
import { Activity, ExternalLink, CheckCircle } from 'lucide-react';
import './components.css';

export default function TransactionLedger({ events }) {
  return (
    <div className="glass-panel ledger-container">
      <div className="flex-header">
        <h2>Smart Contract Event Ledger</h2>
        <span className="badge-outline">
          <Activity size={14} /> Immutable Log
        </span>
      </div>
      
      <div className="ledger-table-wrapper">
        <table className="ledger-table">
          <thead>
            <tr>
              <th>Timestamp</th>
              <th>Checkpoint</th>
              <th>Action</th>
              <th>Transaction Hash</th>
              <th>Amount (XLM)</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {events.length === 0 ? (
              <tr>
                <td colSpan="6" className="text-center empty-state">Waiting for shipment transit events...</td>
              </tr>
            ) : (
              events.map((evt, idx) => (
                <tr key={idx} className="ledger-row animate-fade-in">
                  <td>{evt.time}</td>
                  <td><span className="checkpoint-badge">{evt.checkpoint}</span></td>
                  <td>{evt.action}</td>
                  <td className="hash-cell">
                    {evt.txHash} <ExternalLink size={12} className="hash-icon" />
                  </td>
                  <td className="amount-cell text-gradient">+{evt.amount}</td>
                  <td>
                    <span className="status-success">
                      <CheckCircle size={14} /> Confirmed
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
