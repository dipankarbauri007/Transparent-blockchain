/**
 * Stellar Service — Integration layer for the Stellar blockchain.
 *
 * Provides utility functions for interacting with the Stellar network,
 * including account queries, Horizon API access, and Soroban contract
 * invocation helpers. Used by the frontend to bridge the simulation
 * with real on-chain data when available.
 */

import * as StellarSdk from '@stellar/stellar-sdk';

// ─────────────────────── Configuration ───────────────────────

const STELLAR_NETWORK = 'testnet';
const HORIZON_URL = 'https://horizon-testnet.stellar.org';
const SOROBAN_RPC_URL = 'https://soroban-testnet.stellar.org';
const NETWORK_PASSPHRASE = StellarSdk.Networks.TESTNET;

// Contract ID — set after deploying the Soroban escrow contract
const ESCROW_CONTRACT_ID = import.meta.env.VITE_ESCROW_CONTRACT_ID || '';

// ─────────────────────── Horizon Client ──────────────────────

const horizon = new StellarSdk.Horizon.Server(HORIZON_URL);

/**
 * Fetches account details from Horizon.
 * @param {string} publicKey - Stellar G... public key
 * @returns {Promise<Object>} Account data including balances
 */
export async function getAccountDetails(publicKey) {
  try {
    const account = await horizon.loadAccount(publicKey);
    return {
      id: account.id,
      sequence: account.sequence,
      balances: account.balances.map((b) => ({
        asset: b.asset_type === 'native' ? 'XLM' : `${b.asset_code}:${b.asset_issuer}`,
        balance: b.balance,
      })),
    };
  } catch (error) {
    console.error('Failed to load Stellar account:', error.message);
    return null;
  }
}

/**
 * Fetches the XLM balance for a given account.
 * @param {string} publicKey - Stellar G... public key
 * @returns {Promise<string|null>} XLM balance string or null
 */
export async function getXlmBalance(publicKey) {
  try {
    const account = await horizon.loadAccount(publicKey);
    const native = account.balances.find((b) => b.asset_type === 'native');
    return native ? native.balance : '0';
  } catch (error) {
    console.error('Failed to fetch XLM balance:', error.message);
    return null;
  }
}

/**
 * Fetches recent transactions for an account from Horizon.
 * @param {string} publicKey - Stellar G... public key
 * @param {number} limit - Number of transactions to fetch
 * @returns {Promise<Array>} Array of transaction records
 */
export async function getRecentTransactions(publicKey, limit = 10) {
  try {
    const txs = await horizon
      .transactions()
      .forAccount(publicKey)
      .order('desc')
      .limit(limit)
      .call();
    return txs.records.map((tx) => ({
      id: tx.id,
      hash: tx.hash,
      createdAt: tx.created_at,
      sourceAccount: tx.source_account,
      fee: tx.fee_charged,
      operationCount: tx.operation_count,
      memo: tx.memo || null,
      successful: tx.successful,
    }));
  } catch (error) {
    console.error('Failed to fetch transactions:', error.message);
    return [];
  }
}

/**
 * Fetches recent payment operations for an account.
 * @param {string} publicKey - Stellar G... public key
 * @param {number} limit - Number of payments to fetch
 * @returns {Promise<Array>} Array of payment operations
 */
export async function getPaymentHistory(publicKey, limit = 10) {
  try {
    const payments = await horizon
      .payments()
      .forAccount(publicKey)
      .order('desc')
      .limit(limit)
      .call();
    return payments.records
      .filter((p) => p.type === 'payment')
      .map((p) => ({
        id: p.id,
        from: p.from,
        to: p.to,
        amount: p.amount,
        asset: p.asset_type === 'native' ? 'XLM' : p.asset_code,
        createdAt: p.created_at,
        transactionHash: p.transaction_hash,
      }));
  } catch (error) {
    console.error('Failed to fetch payments:', error.message);
    return [];
  }
}

// ─────────────────────── Soroban Contract ─────────────────────

/**
 * Creates a Soroban RPC client for contract interactions.
 * @returns {StellarSdk.SorobanRpc.Server} Soroban RPC server instance
 */
export function getSorobanServer() {
  return new StellarSdk.SorobanRpc.Server(SOROBAN_RPC_URL);
}

/**
 * Invokes a read-only (simulation) method on the escrow contract.
 * @param {string} method - Contract method name
 * @param {Array} args - Array of ScVal arguments
 * @returns {Promise<Object|null>} Decoded result or null
 */
export async function queryContract(method, args = []) {
  if (!ESCROW_CONTRACT_ID) {
    console.warn('No ESCROW_CONTRACT_ID configured. Running in simulation mode.');
    return null;
  }

  try {
    const server = getSorobanServer();
    const contract = new StellarSdk.Contract(ESCROW_CONTRACT_ID);

    const sourceKeypair = StellarSdk.Keypair.random();
    const sourceAccount = new StellarSdk.Account(sourceKeypair.publicKey(), '0');

    const tx = new StellarSdk.TransactionBuilder(sourceAccount, {
      fee: '100',
      networkPassphrase: NETWORK_PASSPHRASE,
    })
      .addOperation(contract.call(method, ...args))
      .setTimeout(30)
      .build();

    const simResult = await server.simulateTransaction(tx);

    if (StellarSdk.SorobanRpc.Api.isSimulationSuccess(simResult)) {
      return StellarSdk.scValToNative(simResult.result.retval);
    }

    console.error('Contract simulation failed:', simResult);
    return null;
  } catch (error) {
    console.error('Contract query error:', error.message);
    return null;
  }
}

/**
 * Queries the shipment count from the escrow contract.
 * @returns {Promise<number|null>} Shipment count or null if not deployed
 */
export async function getShipmentCount() {
  return queryContract('get_shipment_count');
}

/**
 * Queries shipment details from the escrow contract.
 * @param {number} shipmentId - The shipment ID
 * @returns {Promise<Object|null>} Shipment details or null
 */
export async function getShipmentDetails(shipmentId) {
  return queryContract('get_shipment', [
    StellarSdk.nativeToScVal(shipmentId, { type: 'u64' }),
  ]);
}

/**
 * Queries remaining escrow balance for a shipment.
 * @param {number} shipmentId - The shipment ID
 * @returns {Promise<number|null>} Remaining escrow in stroops or null
 */
export async function getRemainingEscrow(shipmentId) {
  return queryContract('get_remaining_escrow', [
    StellarSdk.nativeToScVal(shipmentId, { type: 'u64' }),
  ]);
}

// ─────────────────────── Utilities ────────────────────────────

/**
 * Validates a Stellar public key format.
 * @param {string} publicKey - Key to validate
 * @returns {boolean} True if valid G... address
 */
export function isValidPublicKey(publicKey) {
  try {
    StellarSdk.Keypair.fromPublicKey(publicKey);
    return true;
  } catch {
    return false;
  }
}

/**
 * Generates a random Stellar keypair (for demo/testing).
 * @returns {{ publicKey: string, secret: string }}
 */
export function generateKeypair() {
  const pair = StellarSdk.Keypair.random();
  return {
    publicKey: pair.publicKey(),
    secret: pair.secret(),
  };
}

/**
 * Formats a Stellar amount from stroops (7 decimal) to display string.
 * @param {number|string} stroops - Amount in stroops
 * @returns {string} Formatted amount
 */
export function formatStellarAmount(stroops) {
  const num = typeof stroops === 'string' ? parseFloat(stroops) : stroops;
  return (num / 10_000_000).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 7,
  });
}

/**
 * Shortens a Stellar hash/address for display.
 * @param {string} hash - Full hash or address
 * @param {number} startChars - Characters to show at start
 * @param {number} endChars - Characters to show at end
 * @returns {string} Shortened string
 */
export function shortenHash(hash, startChars = 8, endChars = 8) {
  if (!hash || hash.length <= startChars + endChars) return hash;
  return `${hash.substring(0, startChars)}...${hash.substring(hash.length - endChars)}`;
}

// ─────────────────────── Exports ─────────────────────────────

export const config = {
  network: STELLAR_NETWORK,
  horizonUrl: HORIZON_URL,
  sorobanRpcUrl: SOROBAN_RPC_URL,
  networkPassphrase: NETWORK_PASSPHRASE,
  contractId: ESCROW_CONTRACT_ID,
};

export default {
  getAccountDetails,
  getXlmBalance,
  getRecentTransactions,
  getPaymentHistory,
  getSorobanServer,
  queryContract,
  getShipmentCount,
  getShipmentDetails,
  getRemainingEscrow,
  isValidPublicKey,
  generateKeypair,
  formatStellarAmount,
  shortenHash,
  config,
};
