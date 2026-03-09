import { Address } from "@btc-vision/transaction";
import { getContract } from "opnet";
import { DEADMAN_VAULT_ABI } from "./deadmanvault-abi";
import { appEnv } from "./env";
import { createOpnetProvider, opnetNetwork } from "./opnet";

const STATUS_MAP = ["UNKNOWN", "ACTIVE", "CLAIMABLE", "CLAIMED", "EMERGENCY"] as const;

export type VaultStatus = (typeof STATUS_MAP)[number];

export type VaultSnapshot = {
  vaultId: bigint;
  owner: string;
  heir: string;
  statusCode: number;
  status: VaultStatus;
  heartbeatIntervalSec: bigint;
  lastHeartbeatSec: bigint;
  createdAtSec: bigint;
  deadlineSec: bigint;
};

type ProviderLike = ReturnType<typeof createOpnetProvider>;

type ContractLike = {
  createVault: (heir: Address, heartbeatIntervalSec: bigint) => Promise<any>;
  heartbeat: (vaultId: bigint) => Promise<any>;
  refreshClaimable: (vaultId: bigint) => Promise<any>;
  triggerEmergency: (vaultId: bigint) => Promise<any>;
  claimBTC: (vaultId: bigint, to: Address) => Promise<any>;
  claimOP20: (vaultId: bigint, tokenId: Address, to: Address, amount: bigint) => Promise<any>;
  ownerOfVault: (vaultId: bigint) => Promise<any>;
  heirOfVault: (vaultId: bigint) => Promise<any>;
  statusOfVault: (vaultId: bigint) => Promise<any>;
  heartbeatIntervalOfVault: (vaultId: bigint) => Promise<any>;
  lastHeartbeatOfVault: (vaultId: bigint) => Promise<any>;
  createdAtOfVault: (vaultId: bigint) => Promise<any>;
  vaultCounter: () => Promise<any>;
};

function contract(provider: ProviderLike, sender?: string | null): ContractLike {
  const senderAddress = sender ? Address.fromString(sender) : undefined;
  return getContract(
    Address.fromString(appEnv.contractAddress),
    DEADMAN_VAULT_ABI,
    provider,
    opnetNetwork,
    senderAddress
  ) as unknown as ContractLike;
}

function statusFromCode(code: number): VaultStatus {
  return STATUS_MAP[code] ?? "UNKNOWN";
}

export async function readVault(vaultId: bigint): Promise<VaultSnapshot> {
  const provider = createOpnetProvider();
  const vault = contract(provider);
  const [owner, heir, status, interval, lastHeartbeat, createdAt] = await Promise.all([
    vault.ownerOfVault(vaultId),
    vault.heirOfVault(vaultId),
    vault.statusOfVault(vaultId),
    vault.heartbeatIntervalOfVault(vaultId),
    vault.lastHeartbeatOfVault(vaultId),
    vault.createdAtOfVault(vaultId)
  ]);

  const statusCode = Number(status.properties.status);
  const heartbeatIntervalSec = BigInt(interval.properties.heartbeatIntervalSec);
  const lastHeartbeatSec = BigInt(lastHeartbeat.properties.lastHeartbeatSec);
  const createdAtSec = BigInt(createdAt.properties.createdAtSec);

  return {
    vaultId,
    owner: owner.properties.owner.toString(),
    heir: heir.properties.heir.toString(),
    statusCode,
    status: statusFromCode(statusCode),
    heartbeatIntervalSec,
    lastHeartbeatSec,
    createdAtSec,
    deadlineSec: lastHeartbeatSec + heartbeatIntervalSec
  };
}

export async function readVaultCounter(): Promise<bigint> {
  const provider = createOpnetProvider();
  const vault = contract(provider);
  const result = await vault.vaultCounter();
  return BigInt(result.properties.vaultCounter);
}

export async function submitCreateVault(params: {
  sender: string;
  heir: string;
  intervalSec: bigint;
  signer: any;
}) {
  const provider = createOpnetProvider();
  const vault = contract(provider, params.sender);
  const simulation = await vault.createVault(Address.fromString(params.heir), params.intervalSec);
  if (simulation.revert) {
    throw new Error(simulation.revert);
  }
  return simulation.sendTransaction({
    signer: params.signer,
    mldsaSigner: null,
    refundTo: params.sender,
    maximumAllowedSatToSpend: 30000n,
    feeRate: 4,
    network: opnetNetwork
  });
}

async function sendMutation(
  methodName: "heartbeat" | "refreshClaimable" | "triggerEmergency",
  params: { sender: string; signer: any; vaultId: bigint }
) {
  const provider = createOpnetProvider();
  const vault = contract(provider, params.sender) as ContractLike &
    Record<string, (vaultId: bigint) => Promise<any>>;
  const simulation = await vault[methodName](params.vaultId);
  if (simulation.revert) {
    throw new Error(simulation.revert);
  }
  return simulation.sendTransaction({
    signer: params.signer,
    mldsaSigner: null,
    refundTo: params.sender,
    maximumAllowedSatToSpend: 30000n,
    feeRate: 4,
    network: opnetNetwork
  });
}

export function submitHeartbeat(params: { sender: string; signer: any; vaultId: bigint }) {
  return sendMutation("heartbeat", params);
}

export function submitRefresh(params: { sender: string; signer: any; vaultId: bigint }) {
  return sendMutation("refreshClaimable", params);
}

export function submitEmergency(params: { sender: string; signer: any; vaultId: bigint }) {
  return sendMutation("triggerEmergency", params);
}

export async function submitClaimBtc(params: {
  sender: string;
  signer: any;
  vaultId: bigint;
  to: string;
}) {
  const provider = createOpnetProvider();
  const vault = contract(provider, params.sender);
  const simulation = await vault.claimBTC(params.vaultId, Address.fromString(params.to));
  if (simulation.revert) {
    throw new Error(simulation.revert);
  }
  return simulation.sendTransaction({
    signer: params.signer,
    mldsaSigner: null,
    refundTo: params.sender,
    maximumAllowedSatToSpend: 35000n,
    feeRate: 4,
    network: opnetNetwork
  });
}

export async function submitClaimOp20(params: {
  sender: string;
  signer: any;
  vaultId: bigint;
  tokenId: string;
  to: string;
  amount: bigint;
}) {
  const provider = createOpnetProvider();
  const vault = contract(provider, params.sender);
  const simulation = await vault.claimOP20(
    params.vaultId,
    Address.fromString(params.tokenId),
    Address.fromString(params.to),
    params.amount
  );
  if (simulation.revert) {
    throw new Error(simulation.revert);
  }
  return simulation.sendTransaction({
    signer: params.signer,
    mldsaSigner: null,
    refundTo: params.sender,
    maximumAllowedSatToSpend: 40000n,
    feeRate: 4,
    network: opnetNetwork
  });
}
