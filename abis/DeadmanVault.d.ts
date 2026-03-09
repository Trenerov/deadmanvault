import { Address, AddressMap, ExtendedAddressMap, SchnorrSignature } from '@btc-vision/transaction';
import { CallResult, OPNetEvent, IOP_NETContract } from 'opnet';

// ------------------------------------------------------------------
// Event Definitions
// ------------------------------------------------------------------

// ------------------------------------------------------------------
// Call Results
// ------------------------------------------------------------------

/**
 * @description Represents the result of the createVault function call.
 */
export type CreateVault = CallResult<
    {
        vaultId: bigint;
    },
    OPNetEvent<never>[]
>;

/**
 * @description Represents the result of the heartbeat function call.
 */
export type Heartbeat = CallResult<{}, OPNetEvent<never>[]>;

/**
 * @description Represents the result of the refreshClaimable function call.
 */
export type RefreshClaimable = CallResult<{}, OPNetEvent<never>[]>;

/**
 * @description Represents the result of the triggerEmergency function call.
 */
export type TriggerEmergency = CallResult<{}, OPNetEvent<never>[]>;

/**
 * @description Represents the result of the claimBTC function call.
 */
export type ClaimBTC = CallResult<{}, OPNetEvent<never>[]>;

/**
 * @description Represents the result of the claimOP20 function call.
 */
export type ClaimOP20 = CallResult<{}, OPNetEvent<never>[]>;

/**
 * @description Represents the result of the ownerOfVault function call.
 */
export type OwnerOfVault = CallResult<
    {
        owner: Address;
    },
    OPNetEvent<never>[]
>;

/**
 * @description Represents the result of the heirOfVault function call.
 */
export type HeirOfVault = CallResult<
    {
        heir: Address;
    },
    OPNetEvent<never>[]
>;

/**
 * @description Represents the result of the statusOfVault function call.
 */
export type StatusOfVault = CallResult<
    {
        status: number;
    },
    OPNetEvent<never>[]
>;

/**
 * @description Represents the result of the heartbeatIntervalOfVault function call.
 */
export type HeartbeatIntervalOfVault = CallResult<
    {
        heartbeatIntervalSec: bigint;
    },
    OPNetEvent<never>[]
>;

/**
 * @description Represents the result of the lastHeartbeatOfVault function call.
 */
export type LastHeartbeatOfVault = CallResult<
    {
        lastHeartbeatSec: bigint;
    },
    OPNetEvent<never>[]
>;

/**
 * @description Represents the result of the createdAtOfVault function call.
 */
export type CreatedAtOfVault = CallResult<
    {
        createdAtSec: bigint;
    },
    OPNetEvent<never>[]
>;

/**
 * @description Represents the result of the vaultCounter function call.
 */
export type VaultCounter = CallResult<
    {
        vaultCounter: bigint;
    },
    OPNetEvent<never>[]
>;

// ------------------------------------------------------------------
// IDeadmanVault
// ------------------------------------------------------------------
export interface IDeadmanVault extends IOP_NETContract {
    createVault(heir: Address, heartbeatIntervalSec: bigint): Promise<CreateVault>;
    heartbeat(vaultId: bigint): Promise<Heartbeat>;
    refreshClaimable(vaultId: bigint): Promise<RefreshClaimable>;
    triggerEmergency(vaultId: bigint): Promise<TriggerEmergency>;
    claimBTC(vaultId: bigint, to: Address): Promise<ClaimBTC>;
    claimOP20(vaultId: bigint, tokenId: Address, to: Address, amount: bigint): Promise<ClaimOP20>;
    ownerOfVault(vaultId: bigint): Promise<OwnerOfVault>;
    heirOfVault(vaultId: bigint): Promise<HeirOfVault>;
    statusOfVault(vaultId: bigint): Promise<StatusOfVault>;
    heartbeatIntervalOfVault(vaultId: bigint): Promise<HeartbeatIntervalOfVault>;
    lastHeartbeatOfVault(vaultId: bigint): Promise<LastHeartbeatOfVault>;
    createdAtOfVault(vaultId: bigint): Promise<CreatedAtOfVault>;
    vaultCounter(): Promise<VaultCounter>;
}
