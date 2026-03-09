import { ABIDataTypes, BitcoinAbiTypes, OP_NET_ABI } from 'opnet';

export const DeadmanVaultEvents = [];

export const DeadmanVaultAbi = [
    {
        name: 'createVault',
        inputs: [
            { name: 'heir', type: ABIDataTypes.ADDRESS },
            { name: 'heartbeatIntervalSec', type: ABIDataTypes.UINT64 },
        ],
        outputs: [{ name: 'vaultId', type: ABIDataTypes.UINT64 }],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'heartbeat',
        inputs: [{ name: 'vaultId', type: ABIDataTypes.UINT64 }],
        outputs: [],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'refreshClaimable',
        inputs: [{ name: 'vaultId', type: ABIDataTypes.UINT64 }],
        outputs: [],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'triggerEmergency',
        inputs: [{ name: 'vaultId', type: ABIDataTypes.UINT64 }],
        outputs: [],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'claimBTC',
        inputs: [
            { name: 'vaultId', type: ABIDataTypes.UINT64 },
            { name: 'to', type: ABIDataTypes.ADDRESS },
        ],
        outputs: [],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'claimOP20',
        inputs: [
            { name: 'vaultId', type: ABIDataTypes.UINT64 },
            { name: 'tokenId', type: ABIDataTypes.ADDRESS },
            { name: 'to', type: ABIDataTypes.ADDRESS },
            { name: 'amount', type: ABIDataTypes.UINT256 },
        ],
        outputs: [],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'ownerOfVault',
        inputs: [{ name: 'vaultId', type: ABIDataTypes.UINT64 }],
        outputs: [{ name: 'owner', type: ABIDataTypes.ADDRESS }],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'heirOfVault',
        inputs: [{ name: 'vaultId', type: ABIDataTypes.UINT64 }],
        outputs: [{ name: 'heir', type: ABIDataTypes.ADDRESS }],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'statusOfVault',
        inputs: [{ name: 'vaultId', type: ABIDataTypes.UINT64 }],
        outputs: [{ name: 'status', type: ABIDataTypes.UINT8 }],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'heartbeatIntervalOfVault',
        inputs: [{ name: 'vaultId', type: ABIDataTypes.UINT64 }],
        outputs: [{ name: 'heartbeatIntervalSec', type: ABIDataTypes.UINT64 }],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'lastHeartbeatOfVault',
        inputs: [{ name: 'vaultId', type: ABIDataTypes.UINT64 }],
        outputs: [{ name: 'lastHeartbeatSec', type: ABIDataTypes.UINT64 }],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'createdAtOfVault',
        inputs: [{ name: 'vaultId', type: ABIDataTypes.UINT64 }],
        outputs: [{ name: 'createdAtSec', type: ABIDataTypes.UINT64 }],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'vaultCounter',
        inputs: [],
        outputs: [{ name: 'vaultCounter', type: ABIDataTypes.UINT64 }],
        type: BitcoinAbiTypes.Function,
    },
    ...DeadmanVaultEvents,
    ...OP_NET_ABI,
];

export default DeadmanVaultAbi;
