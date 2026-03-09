import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const schema = z.object({
  address: z.string().min(8)
});

function explorerBase() {
  return process.env.BTC_EXPLORER_API_BASE ?? "https://mempool.space/testnet/api";
}

export async function GET(request: NextRequest) {
  const parse = schema.safeParse({
    address: request.nextUrl.searchParams.get("address")
  });

  if (!parse.success) {
    return NextResponse.json({ error: "Invalid address" }, { status: 400 });
  }

  const response = await fetch(`${explorerBase()}/address/${parse.data.address}`, {
    next: { revalidate: 15 }
  });

  if (!response.ok) {
    return NextResponse.json({ error: "Failed to read BTC balance" }, { status: 502 });
  }

  const data = (await response.json()) as {
    chain_stats?: { funded_txo_sum?: number; spent_txo_sum?: number };
    mempool_stats?: { funded_txo_sum?: number; spent_txo_sum?: number };
  };

  const chainFunded = data.chain_stats?.funded_txo_sum ?? 0;
  const chainSpent = data.chain_stats?.spent_txo_sum ?? 0;
  const mempoolFunded = data.mempool_stats?.funded_txo_sum ?? 0;
  const mempoolSpent = data.mempool_stats?.spent_txo_sum ?? 0;

  return NextResponse.json({
    address: parse.data.address,
    confirmedSats: chainFunded - chainSpent,
    pendingSats: mempoolFunded - mempoolSpent
  });
}
