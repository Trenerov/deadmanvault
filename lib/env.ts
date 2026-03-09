export const appEnv = {
  contractAddress: process.env.NEXT_PUBLIC_DEADMANVAULT_CONTRACT_ADDRESS ?? "",
  opnetRpcUrl: process.env.NEXT_PUBLIC_OPNET_RPC_URL ?? "https://testnet.opnet.org",
  networkLabel: process.env.NEXT_PUBLIC_NETWORK_LABEL ?? "OP_NET testnet",
  op20Tokens: (process.env.NEXT_PUBLIC_OP20_TOKENS ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean)
};

export function hasConfiguredContract() {
  return Boolean(appEnv.contractAddress);
}
