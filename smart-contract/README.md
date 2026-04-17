# Transparent Payment Escrow — Soroban Smart Contract

A Stellar Soroban smart contract that powers the Transparent Payment Tracker's escrow system. Shippers deposit XLM into the contract, and funds are released incrementally to carriers as cargo reaches each logistics checkpoint.

## Prerequisites

- [Rust](https://www.rust-lang.org/tools/install) (latest stable)
- [Soroban CLI](https://soroban.stellar.org/docs/getting-started/setup)

```bash
# Install Rust
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh

# Add the WASM target
rustup target add wasm32-unknown-unknown

# Install Soroban CLI
cargo install --locked soroban-cli
```

## Build

```bash
cd smart-contract
soroban contract build
```

The compiled WASM will be at:
```
target/wasm32-unknown-unknown/release/escrow_contract.wasm
```

## Test

```bash
cargo test
```

### Test Coverage

| Test | Description |
|---|---|
| `test_full_shipment_flow` | Create shipment → reach all 3 checkpoints → verify delivery and balances |
| `test_partial_refund` | Reach 2/4 checkpoints → admin refunds remaining escrow to shipper |
| `test_double_initialize` | Verifies contract rejects double initialization |
| `test_checkpoint_after_delivery` | Verifies no payments after delivery is complete |
| `test_unauthorized_checkpoint` | Verifies carrier cannot self-confirm checkpoints |

## Deploy to Testnet

```bash
# 1. Configure testnet identity
soroban keys generate --global deployer --network testnet

# 2. Deploy the contract
soroban contract deploy \
  --wasm target/wasm32-unknown-unknown/release/escrow_contract.wasm \
  --source deployer \
  --network testnet

# Save the returned CONTRACT_ID

# 3. Initialize the contract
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

# 4. Create a shipment (3 checkpoints × 500 XLM)
soroban contract invoke \
  --id <CONTRACT_ID> \
  --source shipper \
  --network testnet \
  -- \
  create_shipment \
  --shipper <SHIPPER_ADDRESS> \
  --carrier <CARRIER_ADDRESS> \
  --total_checkpoints 3 \
  --per_checkpoint 5000000000

# 5. Confirm checkpoint reached
soroban contract invoke \
  --id <CONTRACT_ID> \
  --source deployer \
  --network testnet \
  -- \
  checkpoint_reached \
  --caller <ADMIN_ADDRESS> \
  --shipment_id 1
```

## Contract Functions

| Function | Caller | Description |
|---|---|---|
| `initialize` | Admin (once) | Set admin, token, shipper, and carrier addresses |
| `create_shipment` | Shipper | Deposit XLM escrow for a multi-checkpoint shipment |
| `checkpoint_reached` | Admin / Shipper | Release one checkpoint payment to carrier |
| `refund` | Admin | Refund remaining escrow back to shipper |
| `get_shipment` | Anyone | Query shipment details by ID |
| `get_shipment_count` | Anyone | Total shipments created |
| `get_remaining_escrow` | Anyone | Remaining escrowed XLM for a shipment |

## Architecture

```
Shipper ──► create_shipment() ──► XLM held in contract
                                        │
                    ┌───────────────────┤
                    ▼                   ▼
          checkpoint_reached()     refund()
         (admin / shipper)          (admin)
                    │                   │
                    ▼                   ▼
          XLM → Carrier         XLM → Shipper
       (per checkpoint)        (remaining balance)
```

## Shipment Lifecycle

```
Created → InTransit → CheckpointReached → ... → Delivered
                  └──────────────────────────────► Refunded
```
