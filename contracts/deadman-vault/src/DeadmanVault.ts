import {
    AddressMemoryMap,
    Blockchain,
    BytesWriter,
    Calldata,
    EMPTY_POINTER,
    NetEvent,
    OP_NET,
    Revert,
    StoredAddressArray,
    StoredU64,
    StoredU64Array,
    StoredU8Array,
    TransferHelper,
} from '@btc-vision/btc-runtime/runtime';
import { Address } from '@btc-vision/btc-runtime/runtime/types/Address';
import { ADDRESS_BYTE_LENGTH, U64_BYTE_LENGTH, U8_BYTE_LENGTH } from '@btc-vision/btc-runtime/runtime/utils';
import { u256 } from '@btc-vision/as-bignum/assembly';

const STATUS_UNKNOWN: u8 = 0;
const STATUS_ACTIVE: u8 = 1;
const STATUS_CLAIMABLE: u8 = 2;
const STATUS_CLAIMED: u8 = 3;
const STATUS_EMERGENCY: u8 = 4;
const GRACE_PERIOD_SEC: u64 = 30;
const MIN_INTERVAL_SEC: u64 = 120;

@final
class VaultCreatedEvent extends NetEvent {
    constructor(vaultId: u64, owner: Address, heir: Address, intervalSec: u64) {
        const data = new BytesWriter(U64_BYTE_LENGTH * 2 + ADDRESS_BYTE_LENGTH * 2);
        data.writeU64(vaultId);
        data.writeAddress(owner);
        data.writeAddress(heir);
        data.writeU64(intervalSec);
        super('VaultCreated', data);
    }
}

@final
class HeartbeatEvent extends NetEvent {
    constructor(vaultId: u64, atSec: u64) {
        const data = new BytesWriter(U64_BYTE_LENGTH * 2);
        data.writeU64(vaultId);
        data.writeU64(atSec);
        super('Heartbeat', data);
    }
}

@final
class ClaimableEvent extends NetEvent {
    constructor(vaultId: u64, atSec: u64) {
        const data = new BytesWriter(U64_BYTE_LENGTH * 2);
        data.writeU64(vaultId);
        data.writeU64(atSec);
        super('BecameClaimable', data);
    }
}

@final
class EmergencyEvent extends NetEvent {
    constructor(vaultId: u64, atSec: u64) {
        const data = new BytesWriter(U64_BYTE_LENGTH * 2);
        data.writeU64(vaultId);
        data.writeU64(atSec);
        super('EmergencyTriggered', data);
    }
}

@final
class ClaimedEvent extends NetEvent {
    constructor(kind: string, vaultId: u64, to: Address) {
        const data = new BytesWriter(U64_BYTE_LENGTH + ADDRESS_BYTE_LENGTH);
        data.writeU64(vaultId);
        data.writeAddress(to);
        super(kind, data);
    }
}

@final
export class DeadmanVault extends OP_NET {
    private readonly counterPointer: u16 = Blockchain.nextPointer;
    private readonly ownersPointer: u16 = Blockchain.nextPointer;
    private readonly heirsPointer: u16 = Blockchain.nextPointer;
    private readonly statusesPointer: u16 = Blockchain.nextPointer;
    private readonly intervalsPointer: u16 = Blockchain.nextPointer;
    private readonly heartbeatsPointer: u16 = Blockchain.nextPointer;
    private readonly createdAtPointer: u16 = Blockchain.nextPointer;
    private readonly claimedBtcPointer: u16 = Blockchain.nextPointer;
    private readonly claimedOp20Pointer: u16 = Blockchain.nextPointer;

    private readonly counter: StoredU64 = new StoredU64(this.counterPointer, EMPTY_POINTER);
    private readonly owners: StoredAddressArray = new StoredAddressArray(this.ownersPointer, EMPTY_POINTER);
    private readonly heirs: StoredAddressArray = new StoredAddressArray(this.heirsPointer, EMPTY_POINTER);
    private readonly statuses: StoredU8Array = new StoredU8Array(this.statusesPointer, EMPTY_POINTER);
    private readonly heartbeatIntervals: StoredU64Array = new StoredU64Array(this.intervalsPointer, EMPTY_POINTER);
    private readonly lastHeartbeats: StoredU64Array = new StoredU64Array(this.heartbeatsPointer, EMPTY_POINTER);
    private readonly createdAt: StoredU64Array = new StoredU64Array(this.createdAtPointer, EMPTY_POINTER);
    private readonly claimedBtc: AddressMemoryMap = new AddressMemoryMap(this.claimedBtcPointer);
    private readonly claimedOp20: AddressMemoryMap = new AddressMemoryMap(this.claimedOp20Pointer);

    public constructor() {
        super();
    }

    public override onDeployment(_calldata: Calldata): void {
        this.counter.set(0, 0);
        this.counter.save();
    }

    @method(
        { name: 'heir', type: ABIDataTypes.ADDRESS },
        { name: 'heartbeatIntervalSec', type: ABIDataTypes.UINT64 },
    )
    @returns({ name: 'vaultId', type: ABIDataTypes.UINT64 })
    public createVault(calldata: Calldata): BytesWriter {
        const heir = calldata.readAddress();
        const heartbeatIntervalSec = calldata.readU64();
        const owner = Blockchain.tx.sender;

        if (heir.equals(Address.zero())) throw new Revert('Heir is required');
        if (heir.equals(owner)) throw new Revert('Heir must differ from owner');
        if (heartbeatIntervalSec < MIN_INTERVAL_SEC) throw new Revert('Interval too small');

        const nextId = this.counter.get(0) + 1;
        const index = <u32>(nextId - 1);
        const nowSec = Blockchain.block.medianTimestamp;

        this.owners.push(owner);
        this.heirs.push(heir);
        this.statuses.push(STATUS_ACTIVE);
        this.heartbeatIntervals.push(heartbeatIntervalSec);
        this.lastHeartbeats.push(nowSec);
        this.createdAt.push(nowSec);
        this.counter.set(0, nextId);
        this.counter.save();

        this.emitEvent(new VaultCreatedEvent(nextId, owner, heir, heartbeatIntervalSec));

        const writer = new BytesWriter(U64_BYTE_LENGTH);
        writer.writeU64(<u64>(index + 1));
        return writer;
    }

    @method({ name: 'vaultId', type: ABIDataTypes.UINT64 })
    public heartbeat(calldata: Calldata): BytesWriter {
        const vaultId = calldata.readU64();
        this.ensureOwner(vaultId, Blockchain.tx.sender);
        this.ensureStatus(vaultId, STATUS_ACTIVE);

        const index = this.indexOf(vaultId);
        const nowSec = Blockchain.block.medianTimestamp;
        this.lastHeartbeats.set(index, nowSec);
        this.lastHeartbeats.save();
        this.emitEvent(new HeartbeatEvent(vaultId, nowSec));

        return new BytesWriter(0);
    }

    @method({ name: 'vaultId', type: ABIDataTypes.UINT64 })
    public refreshClaimable(calldata: Calldata): BytesWriter {
        const vaultId = calldata.readU64();
        this.refreshIfLate(vaultId);
        return new BytesWriter(0);
    }

    @method({ name: 'vaultId', type: ABIDataTypes.UINT64 })
    public triggerEmergency(calldata: Calldata): BytesWriter {
        const vaultId = calldata.readU64();
        this.ensureOwner(vaultId, Blockchain.tx.sender);
        this.setStatus(vaultId, STATUS_EMERGENCY);
        this.emitEvent(new EmergencyEvent(vaultId, Blockchain.block.medianTimestamp));
        return new BytesWriter(0);
    }

    @method(
        { name: 'vaultId', type: ABIDataTypes.UINT64 },
        { name: 'to', type: ABIDataTypes.ADDRESS },
    )
    public claimBTC(calldata: Calldata): BytesWriter {
        const vaultId = calldata.readU64();
        const to = calldata.readAddress();

        this.ensureHeir(vaultId, Blockchain.tx.sender);
        this.refreshIfLate(vaultId);
        this.ensureStatus(vaultId, STATUS_CLAIMABLE);
        this.requireOutputTo(to);

        this.claimedBtc.set(to, u256.One);
        this.setStatus(vaultId, STATUS_CLAIMED);
        this.emitEvent(new ClaimedEvent('ClaimedBTC', vaultId, to));
        return new BytesWriter(0);
    }

    @method(
        { name: 'vaultId', type: ABIDataTypes.UINT64 },
        { name: 'tokenId', type: ABIDataTypes.ADDRESS },
        { name: 'to', type: ABIDataTypes.ADDRESS },
        { name: 'amount', type: ABIDataTypes.UINT256 },
    )
    public claimOP20(calldata: Calldata): BytesWriter {
        const vaultId = calldata.readU64();
        const tokenId = calldata.readAddress();
        const to = calldata.readAddress();
        const amount = calldata.readU256();

        this.ensureHeir(vaultId, Blockchain.tx.sender);
        this.refreshIfLate(vaultId);
        this.ensureStatus(vaultId, STATUS_CLAIMABLE);
        TransferHelper.transfer(tokenId, to, amount);

        this.claimedOp20.set(to, amount);
        this.setStatus(vaultId, STATUS_CLAIMED);
        this.emitEvent(new ClaimedEvent('ClaimedOP20', vaultId, to));
        return new BytesWriter(0);
    }

    @method({ name: 'vaultId', type: ABIDataTypes.UINT64 })
    @returns({ name: 'owner', type: ABIDataTypes.ADDRESS })
    public ownerOfVault(calldata: Calldata): BytesWriter {
        const writer = new BytesWriter(ADDRESS_BYTE_LENGTH);
        writer.writeAddress(this.owners.get(this.indexOf(calldata.readU64())));
        return writer;
    }

    @method({ name: 'vaultId', type: ABIDataTypes.UINT64 })
    @returns({ name: 'heir', type: ABIDataTypes.ADDRESS })
    public heirOfVault(calldata: Calldata): BytesWriter {
        const writer = new BytesWriter(ADDRESS_BYTE_LENGTH);
        writer.writeAddress(this.heirs.get(this.indexOf(calldata.readU64())));
        return writer;
    }

    @method({ name: 'vaultId', type: ABIDataTypes.UINT64 })
    @returns({ name: 'status', type: ABIDataTypes.UINT8 })
    public statusOfVault(calldata: Calldata): BytesWriter {
        const writer = new BytesWriter(U8_BYTE_LENGTH);
        writer.writeU8(this.statuses.get(this.indexOf(calldata.readU64())));
        return writer;
    }

    @method({ name: 'vaultId', type: ABIDataTypes.UINT64 })
    @returns({ name: 'heartbeatIntervalSec', type: ABIDataTypes.UINT64 })
    public heartbeatIntervalOfVault(calldata: Calldata): BytesWriter {
        const writer = new BytesWriter(U64_BYTE_LENGTH);
        writer.writeU64(this.heartbeatIntervals.get(this.indexOf(calldata.readU64())));
        return writer;
    }

    @method({ name: 'vaultId', type: ABIDataTypes.UINT64 })
    @returns({ name: 'lastHeartbeatSec', type: ABIDataTypes.UINT64 })
    public lastHeartbeatOfVault(calldata: Calldata): BytesWriter {
        const writer = new BytesWriter(U64_BYTE_LENGTH);
        writer.writeU64(this.lastHeartbeats.get(this.indexOf(calldata.readU64())));
        return writer;
    }

    @method({ name: 'vaultId', type: ABIDataTypes.UINT64 })
    @returns({ name: 'createdAtSec', type: ABIDataTypes.UINT64 })
    public createdAtOfVault(calldata: Calldata): BytesWriter {
        const writer = new BytesWriter(U64_BYTE_LENGTH);
        writer.writeU64(this.createdAt.get(this.indexOf(calldata.readU64())));
        return writer;
    }

    @method()
    @returns({ name: 'vaultCounter', type: ABIDataTypes.UINT64 })
    public vaultCounter(_: Calldata): BytesWriter {
        const writer = new BytesWriter(U64_BYTE_LENGTH);
        writer.writeU64(this.counter.get(0));
        return writer;
    }

    private indexOf(vaultId: u64): u32 {
        if (vaultId == 0 || vaultId > this.counter.get(0)) {
            throw new Revert('Vault not found');
        }
        return <u32>(vaultId - 1);
    }

    private ensureOwner(vaultId: u64, sender: Address): void {
        if (!this.owners.get(this.indexOf(vaultId)).equals(sender)) {
            throw new Revert('Only owner');
        }
    }

    private ensureHeir(vaultId: u64, sender: Address): void {
        if (!this.heirs.get(this.indexOf(vaultId)).equals(sender)) {
            throw new Revert('Only heir');
        }
    }

    private ensureStatus(vaultId: u64, expected: u8): void {
        if (this.statuses.get(this.indexOf(vaultId)) != expected) {
            throw new Revert('Invalid vault status');
        }
    }

    private setStatus(vaultId: u64, status: u8): void {
        this.statuses.set(this.indexOf(vaultId), status);
        this.statuses.save();
    }

    private refreshIfLate(vaultId: u64): void {
        const index = this.indexOf(vaultId);
        const status = this.statuses.get(index);
        if (status != STATUS_ACTIVE) return;

        const deadline =
            this.lastHeartbeats.get(index) + this.heartbeatIntervals.get(index) + GRACE_PERIOD_SEC;
        if (Blockchain.block.medianTimestamp > deadline) {
            this.statuses.set(index, STATUS_CLAIMABLE);
            this.statuses.save();
            this.emitEvent(new ClaimableEvent(vaultId, Blockchain.block.medianTimestamp));
        }
    }

    private requireOutputTo(to: Address): void {
        const outputs = Blockchain.tx.outputs;
        const needle = to.toString();
        for (let i = 0; i < outputs.length; i++) {
            const output = outputs[i];
            if (output.hasTo && output.to && output.to == needle && output.value > 0) {
                return;
            }
        }
        throw new Revert('BTC claim output missing');
    }
}
