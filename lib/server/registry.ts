import { neon } from "@neondatabase/serverless";

type VaultRegistryRow = {
  owner_address: string;
  vault_id: string;
  tx_id: string | null;
  created_at: string;
};

function getSql() {
  const url = process.env.DATABASE_URL;
  return url ? neon(url) : null;
}

export async function ensureRegistryTable() {
  const sql = getSql();
  if (!sql) {
    return false;
  }

  await sql`
    CREATE TABLE IF NOT EXISTS deadmanvault_registry (
      owner_address TEXT NOT NULL,
      vault_id BIGINT NOT NULL,
      tx_id TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (owner_address, vault_id)
    )
  `;

  return true;
}

export async function listVaultsForOwner(ownerAddress: string) {
  const sql = getSql();
  if (!sql) {
    return [] as Array<{ vaultId: string; txId: string | null; createdAt: string }>;
  }

  await ensureRegistryTable();
  const rows = (await sql`
    SELECT owner_address, vault_id, tx_id, created_at
    FROM deadmanvault_registry
    WHERE owner_address = ${ownerAddress}
    ORDER BY vault_id DESC
  `) as VaultRegistryRow[];

  return rows.map((row) => ({
    vaultId: row.vault_id,
    txId: row.tx_id,
    createdAt: row.created_at
  }));
}

export async function saveVaultForOwner(input: {
  ownerAddress: string;
  vaultId: string;
  txId?: string | null;
}) {
  const sql = getSql();
  if (!sql) {
    return { persisted: false };
  }

  await ensureRegistryTable();
  await sql`
    INSERT INTO deadmanvault_registry (owner_address, vault_id, tx_id)
    VALUES (${input.ownerAddress}, ${input.vaultId}, ${input.txId ?? null})
    ON CONFLICT (owner_address, vault_id)
    DO UPDATE SET tx_id = COALESCE(EXCLUDED.tx_id, deadmanvault_registry.tx_id)
  `;

  return { persisted: true };
}
