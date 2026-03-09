import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { listVaultsForOwner, saveVaultForOwner } from "@/lib/server/registry";

const getSchema = z.object({
  ownerAddress: z.string().min(8)
});

const postSchema = z.object({
  ownerAddress: z.string().min(8),
  vaultId: z.string().min(1),
  txId: z.string().min(1).optional().nullable()
});

export async function GET(request: NextRequest) {
  const parsed = getSchema.safeParse({
    ownerAddress: request.nextUrl.searchParams.get("ownerAddress")
  });

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid ownerAddress" }, { status: 400 });
  }

  const items = await listVaultsForOwner(parsed.data.ownerAddress);
  return NextResponse.json({ items });
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const parsed = postSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  const result = await saveVaultForOwner(parsed.data);
  return NextResponse.json(result);
}
