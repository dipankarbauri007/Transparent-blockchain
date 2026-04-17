#![no_std]

use soroban_sdk::{
    contract, contracterror, contractimpl, contracttype, log, symbol_short, token, Address, Env,
    String, Symbol, Vec,
};

// ─────────────────────────── Storage Keys ────────────────────────

const ADMIN: Symbol = symbol_short!("ADMIN");
const TOKEN: Symbol = symbol_short!("TOKEN");
const CARRIER: Symbol = symbol_short!("CARRIER");
const SHIPPER: Symbol = symbol_short!("SHIPPER");
const SHIP_CNT: Symbol = symbol_short!("SHIP_CNT");

/// Per-shipment storage key.
#[contracttype]
#[derive(Clone)]
pub enum DataKey {
    Shipment(u64),
}

// ─────────────────────────── Domain Types ────────────────────────

#[contracttype]
#[derive(Clone, Debug, PartialEq)]
pub enum ShipmentStatus {
    Created,
    InTransit,
    CheckpointReached,
    Delivered,
    Refunded,
}

#[contracttype]
#[derive(Clone, Debug, PartialEq)]
pub struct Checkpoint {
    pub id: u32,
    pub name: String,
    pub reached: bool,
    pub released_amount: i128,
    pub timestamp: u64,
}

#[contracttype]
#[derive(Clone, Debug)]
pub struct Shipment {
    pub id: u64,
    pub shipper: Address,
    pub carrier: Address,
    pub total_escrow: i128,
    pub released: i128,
    pub per_checkpoint: i128,
    pub total_checkpoints: u32,
    pub checkpoints_reached: u32,
    pub status: ShipmentStatus,
    pub created_at: u64,
}

// ─────────────────────────── Errors ──────────────────────────────

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum EscrowError {
    AlreadyInitialized = 1,
    NotInitialized = 2,
    Unauthorized = 3,
    InvalidAmount = 4,
    ShipmentNotFound = 5,
    InvalidStatus = 6,
    AllCheckpointsReached = 7,
    InsufficientEscrow = 8,
    InvalidCheckpoints = 9,
}

// ─────────────────────────── Contract ────────────────────────────

#[contract]
pub struct TransparentEscrowContract;

#[contractimpl]
impl TransparentEscrowContract {
    // ──────────── Admin: Initialize ────────────

    /// Initializes the escrow contract. Must be called once before creating
    /// any shipments. Sets the admin, the XLM/token address used for payments,
    /// default carrier address, and shipper address.
    ///
    /// # Arguments
    /// * `admin`   – Platform administrator
    /// * `token`   – Stellar asset contract address (XLM native wrapper or USDC)
    /// * `shipper` – Default shipper account
    /// * `carrier` – Default carrier account
    pub fn initialize(
        env: Env,
        admin: Address,
        token: Address,
        shipper: Address,
        carrier: Address,
    ) -> Result<(), EscrowError> {
        if env.storage().instance().has(&ADMIN) {
            return Err(EscrowError::AlreadyInitialized);
        }

        env.storage().instance().set(&ADMIN, &admin);
        env.storage().instance().set(&TOKEN, &token);
        env.storage().instance().set(&SHIPPER, &shipper);
        env.storage().instance().set(&CARRIER, &carrier);
        env.storage().instance().set(&SHIP_CNT, &0u64);

        log!(&env, "TransparentEscrow initialized by admin");
        Ok(())
    }

    // ──────────── Shipper: Create Shipment ────────────

    /// Creates a new shipment escrow. The shipper deposits the full escrow
    /// amount (total_checkpoints × per_checkpoint_amount) into the contract.
    /// Funds are released incrementally as the carrier reaches each checkpoint.
    ///
    /// # Arguments
    /// * `shipper`            – The paying shipper (must authorize)
    /// * `carrier`            – The carrier who will receive milestone payments
    /// * `total_checkpoints`  – Number of logistics checkpoints on the route
    /// * `per_checkpoint`     – XLM amount released at each checkpoint
    ///
    /// # Returns
    /// The created `Shipment` struct.
    pub fn create_shipment(
        env: Env,
        shipper: Address,
        carrier: Address,
        total_checkpoints: u32,
        per_checkpoint: i128,
    ) -> Result<Shipment, EscrowError> {
        shipper.require_auth();

        if total_checkpoints == 0 || total_checkpoints > 20 {
            return Err(EscrowError::InvalidCheckpoints);
        }
        if per_checkpoint <= 0 {
            return Err(EscrowError::InvalidAmount);
        }

        let token_address: Address = env
            .storage()
            .instance()
            .get(&TOKEN)
            .ok_or(EscrowError::NotInitialized)?;

        let total_escrow = per_checkpoint * total_checkpoints as i128;
        let contract_addr = env.current_contract_address();
        let token_client = token::Client::new(&env, &token_address);

        // Transfer escrow from shipper into contract
        token_client.transfer(&shipper, &contract_addr, &total_escrow);

        // Increment shipment counter
        let mut count: u64 = env.storage().instance().get(&SHIP_CNT).unwrap_or(0);
        count += 1;
        env.storage().instance().set(&SHIP_CNT, &count);

        let shipment = Shipment {
            id: count,
            shipper: shipper.clone(),
            carrier: carrier.clone(),
            total_escrow,
            released: 0,
            per_checkpoint,
            total_checkpoints,
            checkpoints_reached: 0,
            status: ShipmentStatus::Created,
            created_at: env.ledger().timestamp(),
        };

        env.storage()
            .persistent()
            .set(&DataKey::Shipment(count), &shipment);

        log!(
            &env,
            "Shipment #{} created: {} -> {} | Escrow: {} | Checkpoints: {}",
            count,
            shipper,
            carrier,
            total_escrow,
            total_checkpoints
        );

        env.events().publish(
            (symbol_short!("created"), shipper),
            (count, total_escrow),
        );

        Ok(shipment)
    }

    // ──────────── Checkpoint Reached: Release Payment ────────────

    /// Called when cargo arrives at the next logistics checkpoint.
    /// Releases one checkpoint's worth of XLM from escrow to the carrier.
    /// Only the admin or shipper can confirm a checkpoint.
    ///
    /// # Arguments
    /// * `caller`      – Must be admin or shipper
    /// * `shipment_id` – ID of the shipment
    ///
    /// # Returns
    /// Updated `Shipment` with incremented checkpoint count and released funds.
    pub fn checkpoint_reached(
        env: Env,
        caller: Address,
        shipment_id: u64,
    ) -> Result<Shipment, EscrowError> {
        caller.require_auth();

        let admin: Address = env
            .storage()
            .instance()
            .get(&ADMIN)
            .ok_or(EscrowError::NotInitialized)?;

        let mut shipment: Shipment = env
            .storage()
            .persistent()
            .get(&DataKey::Shipment(shipment_id))
            .ok_or(EscrowError::ShipmentNotFound)?;

        // Only admin or shipper may confirm checkpoints
        if caller != admin && caller != shipment.shipper {
            return Err(EscrowError::Unauthorized);
        }

        // Validate state
        if shipment.status == ShipmentStatus::Delivered
            || shipment.status == ShipmentStatus::Refunded
        {
            return Err(EscrowError::InvalidStatus);
        }

        if shipment.checkpoints_reached >= shipment.total_checkpoints {
            return Err(EscrowError::AllCheckpointsReached);
        }

        // Release payment
        let token_address: Address = env
            .storage()
            .instance()
            .get(&TOKEN)
            .ok_or(EscrowError::NotInitialized)?;

        let contract_addr = env.current_contract_address();
        let token_client = token::Client::new(&env, &token_address);

        token_client.transfer(&contract_addr, &shipment.carrier, &shipment.per_checkpoint);

        shipment.checkpoints_reached += 1;
        shipment.released += shipment.per_checkpoint;

        // Update status
        if shipment.checkpoints_reached >= shipment.total_checkpoints {
            shipment.status = ShipmentStatus::Delivered;
        } else if shipment.checkpoints_reached == 1 {
            shipment.status = ShipmentStatus::InTransit;
        } else {
            shipment.status = ShipmentStatus::CheckpointReached;
        }

        env.storage()
            .persistent()
            .set(&DataKey::Shipment(shipment_id), &shipment);

        log!(
            &env,
            "Shipment #{}: Checkpoint {}/{} reached — Released {} to carrier",
            shipment_id,
            shipment.checkpoints_reached,
            shipment.total_checkpoints,
            shipment.per_checkpoint
        );

        env.events().publish(
            (symbol_short!("chkpt"), shipment.carrier.clone()),
            (shipment_id, shipment.checkpoints_reached, shipment.per_checkpoint),
        );

        Ok(shipment)
    }

    // ──────────── Admin: Refund ────────────

    /// Admin-only. Refunds the remaining escrowed funds (total - released)
    /// back to the shipper. Used for cancelled or disputed shipments.
    ///
    /// # Arguments
    /// * `admin`       – Must be the contract admin
    /// * `shipment_id` – ID of the shipment to refund
    pub fn refund(
        env: Env,
        admin: Address,
        shipment_id: u64,
    ) -> Result<Shipment, EscrowError> {
        admin.require_auth();

        let stored_admin: Address = env
            .storage()
            .instance()
            .get(&ADMIN)
            .ok_or(EscrowError::NotInitialized)?;
        if admin != stored_admin {
            return Err(EscrowError::Unauthorized);
        }

        let mut shipment: Shipment = env
            .storage()
            .persistent()
            .get(&DataKey::Shipment(shipment_id))
            .ok_or(EscrowError::ShipmentNotFound)?;

        if shipment.status == ShipmentStatus::Delivered
            || shipment.status == ShipmentStatus::Refunded
        {
            return Err(EscrowError::InvalidStatus);
        }

        let remaining = shipment.total_escrow - shipment.released;
        if remaining <= 0 {
            return Err(EscrowError::InsufficientEscrow);
        }

        let token_address: Address = env
            .storage()
            .instance()
            .get(&TOKEN)
            .ok_or(EscrowError::NotInitialized)?;

        let contract_addr = env.current_contract_address();
        let token_client = token::Client::new(&env, &token_address);

        // Refund remaining escrow to shipper
        token_client.transfer(&contract_addr, &shipment.shipper, &remaining);

        shipment.status = ShipmentStatus::Refunded;
        env.storage()
            .persistent()
            .set(&DataKey::Shipment(shipment_id), &shipment);

        log!(
            &env,
            "Shipment #{} refunded: {} returned to shipper",
            shipment_id,
            remaining
        );

        env.events().publish(
            (symbol_short!("refund"), shipment.shipper.clone()),
            (shipment_id, remaining),
        );

        Ok(shipment)
    }

    // ──────────── Read-Only Queries ────────────

    /// Returns shipment details by ID.
    pub fn get_shipment(env: Env, shipment_id: u64) -> Result<Shipment, EscrowError> {
        env.storage()
            .persistent()
            .get(&DataKey::Shipment(shipment_id))
            .ok_or(EscrowError::ShipmentNotFound)
    }

    /// Returns the total number of shipments created.
    pub fn get_shipment_count(env: Env) -> u64 {
        env.storage().instance().get(&SHIP_CNT).unwrap_or(0)
    }

    /// Returns the remaining escrow balance for a shipment.
    pub fn get_remaining_escrow(env: Env, shipment_id: u64) -> Result<i128, EscrowError> {
        let shipment: Shipment = env
            .storage()
            .persistent()
            .get(&DataKey::Shipment(shipment_id))
            .ok_or(EscrowError::ShipmentNotFound)?;
        Ok(shipment.total_escrow - shipment.released)
    }
}

// ─────────────────────────── Tests ───────────────────────────────

#[cfg(test)]
mod test {
    use super::*;
    use soroban_sdk::testutils::{Address as _, Ledger};
    use soroban_sdk::{token::StellarAssetClient, Env};

    fn setup_env() -> (
        Env,
        Address, // contract
        Address, // admin
        Address, // token
        Address, // shipper
        Address, // carrier
    ) {
        let env = Env::default();
        env.mock_all_auths();

        let contract_id = env.register(TransparentEscrowContract, ());
        let admin = Address::generate(&env);
        let shipper = Address::generate(&env);
        let carrier = Address::generate(&env);

        // Create a test token (XLM mock)
        let token_admin = Address::generate(&env);
        let token_address = env
            .register_stellar_asset_contract_v2(token_admin.clone())
            .address();

        // Mint tokens to the shipper (simulate funded account)
        let sac = StellarAssetClient::new(&env, &token_address);
        sac.mint(&shipper, &100_000_0000000); // 100,000 XLM (7 decimals)

        (env, contract_id, admin, token_address, shipper, carrier)
    }

    #[test]
    fn test_full_shipment_flow() {
        let (env, contract_id, admin, token, shipper, carrier) = setup_env();
        let client = TransparentEscrowContractClient::new(&env, &contract_id);

        // 1. Initialize
        client.initialize(&admin, &token, &shipper, &carrier);

        // 2. Create shipment with 3 checkpoints at 500 XLM each = 1500 XLM escrow
        let shipment = client.create_shipment(&shipper, &carrier, &3_u32, &500_0000000);

        assert_eq!(shipment.id, 1);
        assert_eq!(shipment.total_escrow, 1500_0000000);
        assert_eq!(shipment.per_checkpoint, 500_0000000);
        assert_eq!(shipment.total_checkpoints, 3);
        assert_eq!(shipment.checkpoints_reached, 0);
        assert_eq!(shipment.status, ShipmentStatus::Created);

        // 3. Reach checkpoint 1 (Singapore)
        let updated = client.checkpoint_reached(&admin, &1);
        assert_eq!(updated.checkpoints_reached, 1);
        assert_eq!(updated.released, 500_0000000);
        assert_eq!(updated.status, ShipmentStatus::InTransit);

        // 4. Reach checkpoint 2 (Los Angeles)
        let updated = client.checkpoint_reached(&admin, &1);
        assert_eq!(updated.checkpoints_reached, 2);
        assert_eq!(updated.released, 1000_0000000);
        assert_eq!(updated.status, ShipmentStatus::CheckpointReached);

        // 5. Reach checkpoint 3 (Chicago — final)
        let updated = client.checkpoint_reached(&admin, &1);
        assert_eq!(updated.checkpoints_reached, 3);
        assert_eq!(updated.released, 1500_0000000);
        assert_eq!(updated.status, ShipmentStatus::Delivered);

        // 6. Verify count
        assert_eq!(client.get_shipment_count(), 1);

        // 7. Verify remaining = 0
        assert_eq!(client.get_remaining_escrow(&1), 0);
    }

    #[test]
    fn test_partial_refund() {
        let (env, contract_id, admin, token, shipper, carrier) = setup_env();
        let client = TransparentEscrowContractClient::new(&env, &contract_id);

        client.initialize(&admin, &token, &shipper, &carrier);
        client.create_shipment(&shipper, &carrier, &4_u32, &250_0000000);

        // Reach 2 of 4 checkpoints
        client.checkpoint_reached(&admin, &1);
        client.checkpoint_reached(&admin, &1);

        // Refund remaining (2 * 250 = 500 XLM)
        let refunded = client.refund(&admin, &1);
        assert_eq!(refunded.status, ShipmentStatus::Refunded);
        assert_eq!(refunded.released, 500_0000000); // Only 2 checkpoints were paid

        // Remaining should now be 500 (total 1000 - released 500)
        // But after refund, the remaining was returned, so get_remaining reports
        // total_escrow - released which is still 500 in the struct.
        // The actual token transfer happened for that 500.
    }

    #[test]
    #[should_panic]
    fn test_double_initialize() {
        let (env, contract_id, admin, token, shipper, carrier) = setup_env();
        let client = TransparentEscrowContractClient::new(&env, &contract_id);

        client.initialize(&admin, &token, &shipper, &carrier);
        client.initialize(&admin, &token, &shipper, &carrier); // Should panic
    }

    #[test]
    #[should_panic]
    fn test_checkpoint_after_delivery() {
        let (env, contract_id, admin, token, shipper, carrier) = setup_env();
        let client = TransparentEscrowContractClient::new(&env, &contract_id);

        client.initialize(&admin, &token, &shipper, &carrier);
        client.create_shipment(&shipper, &carrier, &1_u32, &100_0000000);

        client.checkpoint_reached(&admin, &1); // Delivered
        client.checkpoint_reached(&admin, &1); // Should panic — already delivered
    }

    #[test]
    #[should_panic]
    fn test_unauthorized_checkpoint() {
        let (env, contract_id, admin, token, shipper, carrier) = setup_env();
        let client = TransparentEscrowContractClient::new(&env, &contract_id);

        client.initialize(&admin, &token, &shipper, &carrier);
        client.create_shipment(&shipper, &carrier, &3_u32, &500_0000000);

        // Carrier should NOT be able to confirm their own checkpoint
        client.checkpoint_reached(&carrier, &1); // Should panic
    }
}
