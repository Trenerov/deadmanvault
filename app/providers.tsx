"use client";

import type { ReactNode } from "react";
import { WalletConnectProvider } from "@btc-vision/walletconnect";

export function Providers({ children }: { children: ReactNode }) {
  return <WalletConnectProvider theme="moto">{children}</WalletConnectProvider>;
}
