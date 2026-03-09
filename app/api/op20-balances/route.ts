import { NextRequest, NextResponse } from "next/server";
import { Address } from "@btc-vision/transaction";
import { getContract, OP_20_ABI } from "opnet";
import { z } from "zod";
import { appEnv } from "@/lib/env";
import { createOpnetProvider, opnetNetwork } from "@/lib/opnet";

const schema = z.object({
  address: z.string().min(8),
  tokens: z.string().optional()
});

export async function GET(request: NextRequest) {
  const parsed = schema.safeParse({
    address: request.nextUrl.searchParams.get("address"),
    tokens: request.nextUrl.searchParams.get("tokens") ?? undefined
  });

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid address" }, { status: 400 });
  }

  const tokenIds = (parsed.data.tokens ?? appEnv.op20Tokens.join(","))
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

  const provider = createOpnetProvider();
  const owner = Address.fromString(parsed.data.address);

  const items = await Promise.all(
    tokenIds.map(async (tokenId) => {
      try {
        const token = getContract(
          Address.fromString(tokenId),
          OP_20_ABI,
          provider,
          opnetNetwork,
          owner
        ) as any;

        const [symbol, decimals, balance] = await Promise.all([
          token.symbol(),
          token.decimals(),
          token.balanceOf(owner)
        ]);

        return {
          tokenId,
          symbol: String(symbol.properties.symbol),
          decimals: Number(decimals.properties.decimals),
          balance: String(balance.properties.balance)
        };
      } catch (error) {
        return {
          tokenId,
          error: error instanceof Error ? error.message : "Failed to fetch token balance"
        };
      }
    })
  );

  return NextResponse.json({ items });
}
