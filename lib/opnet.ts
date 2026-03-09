import { networks } from "@btc-vision/bitcoin";
import { JSONRpcProvider } from "opnet";
import { appEnv } from "./env";

export const opnetNetwork = networks.opnetTestnet;

export function createOpnetProvider() {
  return new JSONRpcProvider({
    url: appEnv.opnetRpcUrl,
    network: opnetNetwork
  });
}
