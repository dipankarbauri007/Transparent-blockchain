import React from 'react';
import { Wallet, ArrowRightLeft, ShieldCheck } from 'lucide-react';
import './components.css';

export default function WalletDashboard({ balances }) {
  const wallets = [
    {
      id: 'shipper',
      title: 'Shipper Account',
      balance: balances.shipper,
      icon: <Wallet size={20} className="text-blue" />,
      colorClass: 'wallet-blue'
    },
    {
      id: 'contract',
      title: 'Smart Contract Escrow',
      balance: balances.escrow,
      icon: <ShieldCheck size={20} className="text-teal" />,
      colorClass: 'wallet-teal'
    },
    {
      id: 'carrier',
      title: 'Carrier Account',
      balance: balances.carrier,
      icon: <ArrowRightLeft size={20} className="text-cyan" />,
      colorClass: 'wallet-cyan'
    }
  ];

  return (
    <div className="glass-panel dashboard-container">
      <h2>Stellar Network Wallets</h2>
      <p className="subtitle">Real-time micro-payment settlement layer</p>
      
      <div className="wallets-grid">
        {wallets.map(wallet => (
          <div key={wallet.id} className={`wallet-card ${wallet.colorClass}`}>
            <div className="wallet-header">
              {wallet.icon}
              <h3>{wallet.title}</h3>
            </div>
            <div className="wallet-balance">
              <span className="balance-amount">
                {wallet.balance.toLocaleString()} 
              </span>
              <span className="balance-currency">XLM</span>
            </div>
            <div className="wallet-footer">
              <span className="network-indicator">
                <span className="dot pulse"></span> Stellar Mainnet
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
