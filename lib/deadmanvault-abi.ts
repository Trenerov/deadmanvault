import { ABIDataTypes } from "@btc-vision/transaction";
import { BitcoinAbiTypes, type BitcoinInterfaceAbi } from "opnet";

export const DEADMAN_VAULT_ABI: BitcoinInterfaceAbi = [
  {
    name: "createVault",
    constant: false,
    inputs: [
      { name: "heir", type: ABIDataTypes.ADDRESS },
      { name: "heartbeatIntervalSec", type: ABIDataTypes.UINT64 }
    ],
    outputs: [{ name: "vaultId", type: ABIDataTypes.UINT64 }],
    type: BitcoinAbiTypes.Function
  },
  {
    name: "heartbeat",
    constant: false,
    inputs: [{ name: "vaultId", type: ABIDataTypes.UINT64 }],
    outputs: [],
    type: BitcoinAbiTypes.Function
  },
  {
    name: "refreshClaimable",
    constant: false,
    inputs: [{ name: "vaultId", type: ABIDataTypes.UINT64 }],
    outputs: [],
    type: BitcoinAbiTypes.Function
  },
  {
    name: "claimBTC",
    constant: false,
    inputs: [
      { name: "vaultId", type: ABIDataTypes.UINT64 },
      { name: "to", type: ABIDataTypes.ADDRESS }
    ],
    outputs: [],
    type: BitcoinAbiTypes.Function
  },
  {
    name: "claimOP20",
    constant: false,
    inputs: [
      { name: "vaultId", type: ABIDataTypes.UINT64 },
      { name: "tokenId", type: ABIDataTypes.ADDRESS },
      { name: "to", type: ABIDataTypes.ADDRESS },
      { name: "amount", type: ABIDataTypes.UINT256 }
    ],
    outputs: [],
    type: BitcoinAbiTypes.Function
  },
  {
    name: "triggerEmergency",
    constant: false,
    inputs: [{ name: "vaultId", type: ABIDataTypes.UINT64 }],
    outputs: [],
    type: BitcoinAbiTypes.Function
  },
  {
    name: "ownerOfVault",
    constant: true,
    inputs: [{ name: "vaultId", type: ABIDataTypes.UINT64 }],
    outputs: [{ name: "owner", type: ABIDataTypes.ADDRESS }],
    type: BitcoinAbiTypes.Function
  },
  {
    name: "heirOfVault",
    constant: true,
    inputs: [{ name: "vaultId", type: ABIDataTypes.UINT64 }],
    outputs: [{ name: "heir", type: ABIDataTypes.ADDRESS }],
    type: BitcoinAbiTypes.Function
  },
  {
    name: "statusOfVault",
    constant: true,
    inputs: [{ name: "vaultId", type: ABIDataTypes.UINT64 }],
    outputs: [{ name: "status", type: ABIDataTypes.UINT8 }],
    type: BitcoinAbiTypes.Function
  },
  {
    name: "heartbeatIntervalOfVault",
    constant: true,
    inputs: [{ name: "vaultId", type: ABIDataTypes.UINT64 }],
    outputs: [{ name: "heartbeatIntervalSec", type: ABIDataTypes.UINT64 }],
    type: BitcoinAbiTypes.Function
  },
  {
    name: "lastHeartbeatOfVault",
    constant: true,
    inputs: [{ name: "vaultId", type: ABIDataTypes.UINT64 }],
    outputs: [{ name: "lastHeartbeatSec", type: ABIDataTypes.UINT64 }],
    type: BitcoinAbiTypes.Function
  },
  {
    name: "createdAtOfVault",
    constant: true,
    inputs: [{ name: "vaultId", type: ABIDataTypes.UINT64 }],
    outputs: [{ name: "createdAtSec", type: ABIDataTypes.UINT64 }],
    type: BitcoinAbiTypes.Function
  },
  {
    name: "vaultCounter",
    constant: true,
    inputs: [],
    outputs: [{ name: "vaultCounter", type: ABIDataTypes.UINT64 }],
    type: BitcoinAbiTypes.Function
  }
];
