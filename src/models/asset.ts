/**
 * @module models/asset
 * @description Domain types for Stellar assets.
 */

/** Identifies a Stellar asset type. */
export type AssetType = 'native' | 'credit_alphanum4' | 'credit_alphanum12' | 'liquidity_pool_shares';

/** A fully qualified Stellar asset. */
export interface Asset {
  /** Asset type discriminant. */
  readonly type: AssetType;
  /** Asset code (e.g. "XLM", "USDC"). Native asset has code "XLM". */
  readonly code: string;
  /** Issuer account ID. Undefined for native XLM. */
  readonly issuer: string | undefined;
}

/** Asset amount represented as a canonical decimal string (no floats). */
export type AssetAmount = string;

/** Asset with an associated balance amount. */
export interface AssetBalance {
  readonly asset: Asset;
  /** Decimal string balance, e.g. "100.5000000". */
  readonly amount: AssetAmount;
}
