import fs from "node:fs";
import path from "node:path";
import { networks } from "@btc-vision/bitcoin";
import {
  AddressTypes,
  MLDSASecurityLevel,
  Mnemonic,
  TransactionFactory
} from "@btc-vision/transaction";
import { JSONRpcProvider } from "opnet";

const required = ["DEPLOYER_MNEMONIC"];
for (const key of required) {
  if (!process.env[key]) {
    throw new Error(`Missing required env var: ${key}`);
  }
}

const rpcUrl = process.env.OPNET_RPC_URL ?? "https://testnet.opnet.org";
const wasmPath =
  process.env.DEADMANVAULT_WASM_PATH ??
  path.resolve("contracts/deadman-vault/build/DeadmanVault.wasm");
const feeRate = Number.parseInt(process.env.OPNET_FEE_RATE ?? "5", 10);
const gasSatFee = BigInt(process.env.OPNET_GAS_SAT_FEE ?? "10000");
const priorityFee = BigInt(process.env.OPNET_PRIORITY_FEE ?? "0");

const network = networks.opnetTestnet;
const provider = new JSONRpcProvider({
  url: rpcUrl,
  network
});

const mnemonic = new Mnemonic(
  process.env.DEPLOYER_MNEMONIC,
  process.env.DEPLOYER_PASSPHRASE ?? "",
  network,
  MLDSASecurityLevel.LEVEL2
);
const wallet = mnemonic.deriveOPWallet(AddressTypes.P2TR, 0);

const bytecode = fs.readFileSync(wasmPath);
const utxos = await provider.utxoManager.getUTXOs({
  address: wallet.p2tr
});

if (!utxos.length) {
  throw new Error(`No UTXOs found for ${wallet.p2tr}`);
}

const challenge = await provider.getChallenge();
const factory = new TransactionFactory();

const deployment = await factory.signDeployment({
  from: wallet.p2tr,
  utxos,
  signer: wallet.keypair,
  mldsaSigner: wallet.mldsaKeypair,
  network,
  feeRate,
  priorityFee,
  gasSatFee,
  bytecode,
  challenge,
  linkMLDSAPublicKeyToAddress: true,
  revealMLDSAPublicKey: true
});

const funding = await provider.sendRawTransaction(deployment.transaction[0], false);
const reveal = await provider.sendRawTransaction(deployment.transaction[1], false);

console.log(
  JSON.stringify(
    {
      contractAddress: deployment.contractAddress,
      fundingTxId: funding.txid,
      revealTxId: reveal.txid
    },
    null,
    2
  )
);
