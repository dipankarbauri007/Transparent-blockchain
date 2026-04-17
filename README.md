# 🚀 Transparent Payment Tracker — Stellar Blockchain

A real-time supply-chain payment tracker built on the **Stellar Network**. This application demonstrates how Soroban smart contract escrow can automate milestone payments as goods transit through international logistics checkpoints — bringing full transparency, immutability, and trust to cross-border trade finance.

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![Stellar](https://img.shields.io/badge/Stellar-SDK-000000?logo=stellar&logoColor=white)
![Soroban](https://img.shields.io/badge/Soroban-Smart%20Contract-7B61FF)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![Rust](https://img.shields.io/badge/Rust-Soroban-DEA584?logo=rust&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-green)

---

## 📋 Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Architecture](#architecture)
- [Tech Stack](#tech-stack)
- [Getting Started](#getting-started)
- [Smart Contract](#smart-contract)
- [Stellar SDK Integration](#stellar-sdk-integration)
- [Project Structure](#project-structure)
- [How the Simulation Works](#how-the-simulation-works)
- [Deployment Guide](#deployment-guide)
- [Future Roadmap](#future-roadmap)
- [Contributing](#contributing)
- [License](#license)

---

## Overview

Traditional supply-chain payments rely on slow manual verification, paper-based invoicing, and trust intermediaries. **Transparent Payment Tracker** reimagines this process using the Stellar blockchain and Soroban smart contracts:

- **Shippers** fund a smart contract escrow before shipment departure.
- As cargo passes each **logistics checkpoint** (verified on-chain), the escrow **automatically releases milestone payments** to the carrier.
- Every transaction is recorded on an **immutable ledger** visible to all stakeholders.
- The **Soroban smart contract** handles all escrow logic — deposits, milestone releases, and refunds — trustlessly on-chain.

---

## Features

| Feature | Description |
|---|---|
| 🔗 **Soroban Smart Contract** | Rust-based escrow contract deployed on the Stellar network for trustless milestone payments |
| 🌐 **Stellar SDK Integration** | `@stellar/stellar-sdk` powers account lookups, transaction queries, and Soroban contract invocations |
| 🗺️ **Live Transit Map** | Animated route visualization across 4 international checkpoints (Shenzhen → Singapore → Los Angeles → Chicago) |
| 💰 **Wallet Dashboard** | Real-time XLM balance tracking for Shipper, Escrow, and Carrier accounts |
| 📜 **Transaction Ledger** | Immutable event log showing every escrow release with real Stellar-format transaction hashes |
| 🎮 **Simulation Engine** | Play/Pause/Reset controls to drive the shipment through its route |
| 🎨 **Premium UI** | Glassmorphism design, smooth micro-animations, and a dark-mode interface |
| 📱 **Responsive Layout** | Fully adaptive design for desktop, tablet, and mobile |

---

## Architecture

```
┌──────────────────────────────────────────────────────────────┐
│                    Frontend (React + Vite)                    │
│                                                              │
│  ┌──────────────┐  ┌──────────────┐  ┌────────────────────┐ │
│  │  Simulation   │  │  MapTracker  │  │  Wallet Dashboard  │ │
│  │  Controls     │  │  (Route Viz) │  │  (XLM Balances)    │ │
│  └──────┬────────┘  └──────┬───────┘  └────────┬───────────┘ │
│         └─────────┬────────┴───────────────────┘             │
│                   │                                          │
│          ┌────────▼─────────┐                                │
│          │    App State     │                                 │
│          │  (React Hooks)   │                                 │
│          └────────┬─────────┘                                │
│                   │                                          │
│     ┌─────────────▼──────────────┐   ┌─────────────────────┐│
│     │  stellarService.js         │   │  Transaction Ledger  ││
│     │  ┌─────────────────────┐   │   │  (Event Log)         ││
│     │  │ Horizon API Client  │   │   └─────────────────────┘│
│     │  │ Soroban RPC Client  │   │                           │
│     │  │ Contract Queries    │   │                           │
│     │  └─────────────────────┘   │                           │
│     └────────────┬───────────────┘                           │
│                  │                                           │
└──────────────────┼───────────────────────────────────────────┘
                   │
                   ▼
┌──────────────────────────────────────────────────────────────┐
│              Stellar Network (Testnet / Mainnet)             │
│                                                              │
│  ┌─────────────────────────────────────────────────────────┐ │
│  │         Soroban Smart Contract (Escrow)                 │ │
│  │                                                         │ │
│  │  initialize()          create_shipment()                │ │
│  │  checkpoint_reached()  refund()                         │ │
│  │  get_shipment()        get_remaining_escrow()           │ │
│  └─────────────────────────────────────────────────────────┘ │
│                                                              │
│  Horizon API ───── Account Balances, Tx History, Payments    │
│  Soroban RPC ───── Contract Invocation & Simulation          │
└──────────────────────────────────────────────────────────────┘
```

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | React 19 + Vite 8 |
| **Blockchain SDK** | `@stellar/stellar-sdk` |
| **Smart Contract** | Rust + Soroban SDK 21.7.4 |
| **Styling** | Vanilla CSS with glassmorphism design system |
| **Icons** | Lucide React |
| **Fonts** | Inter + Outfit (Google Fonts) |
| **Linting** | ESLint 9 with React Hooks plugin |

---

## Getting Started

### Prerequisites

- **Node.js** ≥ 18.x
- **npm** ≥ 9.x
- **Rust** (for smart contract development)
- **Soroban CLI** (for contract deployment)

### Installation

```bash
# Clone the repository
git clone https://github.com/your-username/Transparent-blockchain.git
cd Transparent-blockchain

# Install frontend dependencies
npm install

# Start the development server
npm run dev
```

The app will be available at `http://localhost:5173`.

### Environment Setup

```bash
# Copy the environment template
cp .env.example .env

# Edit .env with your deployed contract ID (optional — app works in simulation mode without it)
# VITE_ESCROW_CONTRACT_ID=your_contract_id_here
```

### Build for Production

```bash
npm run build
npm run preview
```

---

## Smart Contract

The `smart-contract/` directory contains a complete **Soroban escrow contract** written in Rust:

### Contract Functions

| Function | Caller | Description |
|---|---|---|
| `initialize` | Admin (once) | Set admin, XLM token, shipper, and carrier addresses |
| `create_shipment` | Shipper | Deposit XLM escrow for a multi-checkpoint shipment |
| `checkpoint_reached` | Admin / Shipper | Release one checkpoint payment to carrier |
| `refund` | Admin | Refund remaining escrow back to shipper |
| `get_shipment` | Anyone | Query shipment details by ID |
| `get_shipment_count` | Anyone | Total shipments created |
| `get_remaining_escrow` | Anyone | Remaining escrowed XLM for a shipment |

### Build & Test

```bash
cd smart-contract

# Build the WASM binary
soroban contract build

# Run tests (5 tests covering full flow, refunds, auth guards)
cargo test
```

### Shipment Lifecycle

```
Created → InTransit → CheckpointReached → ... → Delivered
                  └──────────────────────────────► Refunded
```

📄 See [smart-contract/README.md](smart-contract/README.md) for detailed deployment and invocation instructions.

---

## Stellar SDK Integration

The frontend integrates `@stellar/stellar-sdk` through a dedicated service layer (`src/services/stellarService.js`):

### Horizon API (Account & Transaction Data)
- `getAccountDetails(publicKey)` — Full account info including balances
- `getXlmBalance(publicKey)` — XLM balance for an account
- `getRecentTransactions(publicKey)` — Recent transaction history
- `getPaymentHistory(publicKey)` — Payment operation history

### Soroban RPC (Smart Contract)
- `queryContract(method, args)` — Read-only contract simulation
- `getShipmentCount()` — Total shipments from the escrow contract
- `getShipmentDetails(id)` — Shipment info by ID
- `getRemainingEscrow(id)` — Remaining locked funds

### Utilities
- `generateKeypair()` — Generate real Stellar keypairs (used for demo tx hashes)
- `isValidPublicKey(key)` — Validate Stellar G... addresses
- `shortenHash(hash)` — Format long hashes for display
- `formatStellarAmount(stroops)` — Convert stroops to human-readable XLM

---

## Project Structure

```
Transparent-blockchain/
├── smart-contract/                    # ── Soroban Smart Contract ──
│   ├── Cargo.toml                     # Workspace config (soroban-sdk 21.7.4)
│   ├── README.md                      # Contract build/test/deploy docs
│   └── contracts/
│       └── escrow/
│           ├── Cargo.toml             # Crate config (cdylib WASM output)
│           └── src/
│               └── lib.rs             # Escrow contract (Rust, 370+ lines, 5 tests)
├── src/                               # ── React Frontend ──
│   ├── services/
│   │   └── stellarService.js          # Stellar SDK integration layer
│   ├── components/
│   │   ├── MapTracker.jsx             # Animated route visualization
│   │   ├── WalletDashboard.jsx        # Stellar wallet balance cards
│   │   ├── TransactionLedger.jsx      # Immutable event log table
│   │   ├── SimulationControls.jsx     # Play/Pause/Reset UI
│   │   └── components.css             # Component-scoped styles
│   ├── assets/                        # Static assets (images, SVGs)
│   ├── App.jsx                        # Root component & simulation logic
│   ├── App.css                        # App layout styles
│   ├── index.css                      # Global design system
│   └── main.jsx                       # React entry point
├── public/                            # Static files (favicon, icons)
├── .env.example                       # Environment variable template
├── index.html                         # HTML shell
├── vite.config.js                     # Vite configuration
├── eslint.config.js                   # ESLint flat config
├── package.json                       # Dependencies (includes @stellar/stellar-sdk)
└── README.md                          # This file
```

---

## How the Simulation Works

1. **Start** — Click "Start Simulation" to begin the shipment journey.
2. **Transit** — The cargo moves between 4 checkpoints:
   - 🏭 **SZX** — Shenzhen (Origin)
   - 🚢 **SIN** — Singapore (Port)
   - 🚢 **LAX** — Los Angeles (Port)
   - 🏢 **ORD** — Chicago (Destination)
3. **Auto-Payment** — Each time cargo arrives at a checkpoint, the smart contract escrow automatically releases **500 XLM** to the carrier.
4. **Ledger** — Every payment is logged with a timestamp, checkpoint ID, real Stellar-format transaction hash (generated via `@stellar/stellar-sdk`), and confirmation status.
5. **Reset** — Click "Reset" to restart the full simulation from scratch.

> **Note:** When a `VITE_ESCROW_CONTRACT_ID` is configured in `.env`, the app can query the deployed Soroban contract for real on-chain shipment data via the Stellar service layer.

---

## Deployment Guide

### 1. Deploy the Smart Contract

```bash
cd smart-contract

# Build
soroban contract build

# Generate deployer identity
soroban keys generate --global deployer --network testnet

# Deploy to testnet
soroban contract deploy \
  --wasm target/wasm32-unknown-unknown/release/escrow_contract.wasm \
  --source deployer \
  --network testnet

# Copy the returned CONTRACT_ID
```

### 2. Initialize the Contract

```bash
soroban contract invoke \
  --id <CONTRACT_ID> \
  --source deployer \
  --network testnet \
  -- \
  initialize \
  --admin <ADMIN_ADDRESS> \
  --token <XLM_TOKEN_ADDRESS> \
  --shipper <SHIPPER_ADDRESS> \
  --carrier <CARRIER_ADDRESS>
```

### 3. Connect the Frontend

```bash
# In the project root
echo "VITE_ESCROW_CONTRACT_ID=<CONTRACT_ID>" > .env
npm run dev
```

---

## Future Roadmap

- [ ] **Live Contract Queries** — Replace simulation balances with real Soroban contract state
- [ ] **Freighter Wallet** — Connect user wallets via the Freighter browser extension
- [ ] **Real Transaction Submission** — Submit `checkpoint_reached` calls from the frontend
- [ ] **Stellar Explorer Links** — Link transaction hashes to stellar.expert for on-chain verification
- [ ] **Multi-Asset Support** — Support USDC and other Stellar-issued tokens alongside XLM
- [ ] **IoT Checkpoint Verification** — Integrate GPS/RFID data as oracle inputs
- [ ] **Multi-Party Dashboard** — Separate views for shippers, carriers, and auditors
- [ ] **Mainnet Deployment** — Production configuration with mainnet passphrase

---

## Contributing

Contributions are welcome! Please follow these steps:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/live-contract-queries`)
3. Commit your changes (`git commit -m 'Add live Soroban contract queries'`)
4. Push to the branch (`git push origin feature/live-contract-queries`)
5. Open a Pull Request

---

## License

This project is licensed under the MIT License. See the [LICENSE](LICENSE) file for details.

---

<p align="center">
  Built with ❤️ on the <strong>Stellar Network</strong> using <strong>Soroban Smart Contracts</strong>
</p>
