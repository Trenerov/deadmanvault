"use client";

import { useEffect, useMemo, useState } from "react";
import { useWalletConnect } from "@btc-vision/walletconnect";
import clsx from "clsx";
import {
  readVault,
  readVaultCounter,
  submitClaimBtc,
  submitClaimOp20,
  submitCreateVault,
  submitEmergency,
  submitHeartbeat,
  submitRefresh,
  type VaultSnapshot
} from "@/lib/deadmanvault-client";
import { appEnv, hasConfiguredContract } from "@/lib/env";
import { formatBtcSats, formatCountdown, formatDateFromSec, shortAddress } from "@/lib/format";

const INTERVALS = [
  { label: "2 minutes", value: 120n },
  { label: "10 minutes", value: 600n },
  { label: "1 hour", value: 3600n },
  { label: "1 day", value: 86400n }
];

const STORAGE_KEY = "deadmanvault:vault-ids";

function MetricCard({
  label,
  value,
  caption
}: {
  label: string;
  value: string;
  caption: string;
}) {
  return (
    <div className="metric-card">
      <span className="eyebrow">{label}</span>
      <strong>{value}</strong>
      <span className="muted">{caption}</span>
    </div>
  );
}

function WalletButton() {
  const { openConnectModal, disconnect, walletAddress, connecting, network } = useWalletConnect();

  if (connecting) {
    return <button className="ghost">Connecting...</button>;
  }

  if (!walletAddress) {
    return <button onClick={openConnectModal}>Connect wallet</button>;
  }

  return (
    <div className="wallet-box">
      <div className="wallet-meta">
        <div className="eyebrow">Wallet</div>
        <strong>{shortAddress(walletAddress)}</strong>
        <div className="muted">{network?.network ?? "Unknown network"}</div>
      </div>
      <button className="ghost" onClick={disconnect}>
        Disconnect
      </button>
    </div>
  );
}

export function AppShell() {
  const { walletAddress, signer, openConnectModal } = useWalletConnect();
  const [heirAddress, setHeirAddress] = useState("");
  const [intervalSec, setIntervalSec] = useState("120");
  const [vaultInput, setVaultInput] = useState("");
  const [vault, setVault] = useState<VaultSnapshot | null>(null);
  const [knownVaultIds, setKnownVaultIds] = useState<string[]>([]);
  const [vaultCounter, setVaultCounter] = useState<bigint>(0n);
  const [btcBalance, setBtcBalance] = useState<number | null>(null);
  const [btcPending, setBtcPending] = useState<number | null>(null);
  const [op20Balances, setOp20Balances] = useState<
    Array<{ tokenId: string; symbol?: string; decimals?: number; balance?: string; error?: string }>
  >([]);
  const [claimTo, setClaimTo] = useState("");
  const [op20TokenId, setOp20TokenId] = useState(appEnv.op20Tokens[0] ?? "");
  const [op20Amount, setOp20Amount] = useState("0");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const canTransact = Boolean(walletAddress && signer && hasConfiguredContract());
  const currentStatus = vault?.status ?? "UNKNOWN";
  const knownTokenIds = useMemo(() => appEnv.op20Tokens, []);
  const canCreate = canTransact && heirAddress.trim().length > 0;
  const ownerRole =
    vault && walletAddress ? walletAddress.toLowerCase() === vault.owner.toLowerCase() : false;
  const heirRole =
    vault && walletAddress ? walletAddress.toLowerCase() === vault.heir.toLowerCase() : false;

  useEffect(() => {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored) {
      setKnownVaultIds(JSON.parse(stored));
    }
  }, []);

  useEffect(() => {
    if (!walletAddress) {
      return;
    }

    fetch(`/api/vault-registry?ownerAddress=${encodeURIComponent(walletAddress)}`)
      .then((response) => response.json())
      .then((data: { items?: Array<{ vaultId: string }> }) => {
        const fromRegistry = (data.items ?? []).map((item) => item.vaultId);
        setKnownVaultIds((current) => Array.from(new Set([...fromRegistry, ...current])));
      })
      .catch(() => undefined);
  }, [walletAddress]);

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(knownVaultIds));
  }, [knownVaultIds]);

  useEffect(() => {
    readVaultCounter().then(setVaultCounter).catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!vault) {
      return;
    }

    const run = async () => {
      try {
        const nextVault = await readVault(vault.vaultId);
        setVault(nextVault);
      } catch {
        // Keep polling quiet.
      }
    };

    void run();
    const timer = window.setInterval(() => {
      void run();
    }, 10000);

    return () => window.clearInterval(timer);
  }, [vault?.vaultId]);

  useEffect(() => {
    if (!vault || !hasConfiguredContract()) {
      return;
    }

    const address = appEnv.contractAddress;
    fetch(`/api/btc-balance?address=${encodeURIComponent(address)}`)
      .then((response) => response.json())
      .then((data: { confirmedSats?: number; pendingSats?: number }) => {
        setBtcBalance(data.confirmedSats ?? 0);
        setBtcPending(data.pendingSats ?? 0);
      })
      .catch(() => {
        setBtcBalance(null);
        setBtcPending(null);
      });

    fetch(`/api/op20-balances?address=${encodeURIComponent(address)}`)
      .then((response) => response.json())
      .then(
        (data: {
          items?: Array<{
            tokenId: string;
            symbol?: string;
            decimals?: number;
            balance?: string;
            error?: string;
          }>;
        }) => {
          setOp20Balances(data.items ?? []);
        }
      )
      .catch(() => {
        setOp20Balances([]);
      });
  }, [vault?.vaultId]);

  function pushKnownVault(vaultId: bigint) {
    const value = vaultId.toString();
    setKnownVaultIds((current) => (current.includes(value) ? current : [value, ...current]));
    setVaultInput(value);
  }

  async function loadVaultByInput() {
    if (!vaultInput.trim()) {
      return;
    }

    try {
      setError(null);
      const nextVault = await readVault(BigInt(vaultInput.trim()));
      setVault(nextVault);
      pushKnownVault(nextVault.vaultId);
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "Failed to load vault");
    }
  }

  async function withAction(name: string, fn: () => Promise<void>) {
    try {
      setBusy(name);
      setError(null);
      setNotice(null);
      await fn();
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "Transaction failed");
    } finally {
      setBusy(null);
    }
  }

  return (
    <main className="page">
      <section className="hero-shell">
        <div className="hero-surface">
          <div className="hero-copy">
            <p className="eyebrow">Bitcoin inheritance protocol on OP_NET</p>
            <h1>DeadmanVault</h1>
            <p className="hero-text">
              Owner creates a vault, keeps it alive with heartbeats, and the heir can claim once
              the deadline expires. BTC and OP_20 balances stay visible from one screen.
            </p>
            <div className="hero-badges">
              <span className="hero-badge">Live contract calls</span>
              <span className="hero-badge">Contest-ready MVP</span>
              <span className="hero-badge">{appEnv.networkLabel}</span>
            </div>
          </div>

          <div className="hero-side">
            <div className="hero-topbar">
              <div className="network-pill">
                <span className="network-dot" />
                <span>{appEnv.networkLabel}</span>
              </div>
              <WalletButton />
            </div>

            <div className="hero-grid">
              <MetricCard
                label="Vaults"
                value={vaultCounter.toString()}
                caption="Created on the current contract"
              />
              <MetricCard
                label="Contract"
                value={hasConfiguredContract() ? shortAddress(appEnv.contractAddress) : "Missing"}
                caption={
                  hasConfiguredContract()
                    ? "Configured for live transactions"
                    : "Set env before production deploy"
                }
              />
              <MetricCard
                label="Loaded vault"
                value={vault ? `#${vault.vaultId.toString()}` : "None"}
                caption={vault ? currentStatus : "Load a vault to manage actions"}
              />
              <MetricCard
                label="Next unlock"
                value={vault ? formatCountdown(vault.deadlineSec) : "--"}
                caption={vault ? formatDateFromSec(vault.deadlineSec) : "No vault selected"}
              />
            </div>
          </div>
        </div>
      </section>

      {!hasConfiguredContract() ? (
        <section className="banner warning">
          <strong>Set `NEXT_PUBLIC_DEADMANVAULT_CONTRACT_ADDRESS` before deploying.</strong>
          <p>
            The app is wired for live OP_NET calls. Without the deployed contract address it will
            not submit transactions.
          </p>
        </section>
      ) : null}

      <section className="workspace-grid">
        <article className="panel panel-form">
          <div className="panel-head">
            <div>
              <p className="eyebrow">Owner flow</p>
              <h2>Create vault</h2>
            </div>
            <span className="chip accent">New vault</span>
          </div>

          <p className="section-copy">
            Register the heir and set the heartbeat interval. The owner must keep the vault alive
            until inheritance should become claimable.
          </p>

          <label>
            Heir address
            <input
              value={heirAddress}
              onChange={(event) => setHeirAddress(event.target.value)}
              placeholder="op1..."
            />
          </label>

          <label>
            Heartbeat interval
            <select value={intervalSec} onChange={(event) => setIntervalSec(event.target.value)}>
              {INTERVALS.map((item) => (
                <option key={item.value.toString()} value={item.value.toString()}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>

          <button
            disabled={!canCreate}
            onClick={() =>
              withAction("create", async () => {
                if (!walletAddress || !signer) {
                  openConnectModal();
                  return;
                }

                const receipt = await submitCreateVault({
                  sender: walletAddress,
                  heir: heirAddress,
                  intervalSec: BigInt(intervalSec),
                  signer
                });

                setNotice(`Create tx broadcast: ${receipt.transactionId}`);
                const nextCounter = await readVaultCounter();
                setVaultCounter(nextCounter);
                const createdVaultId = nextCounter;
                await fetch("/api/vault-registry", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    ownerAddress: walletAddress,
                    vaultId: createdVaultId.toString(),
                    txId: receipt.transactionId
                  })
                }).catch(() => undefined);
                pushKnownVault(createdVaultId);
                setVault(await readVault(createdVaultId));
              })
            }
          >
            {busy === "create" ? "Broadcasting..." : "Create vault"}
          </button>
        </article>

        <article className="panel panel-form">
          <div className="panel-head">
            <div>
              <p className="eyebrow">Lookup</p>
              <h2>Open vault</h2>
            </div>
            <span className="chip">
              Contract #{appEnv.contractAddress ? shortAddress(appEnv.contractAddress) : "-"}
            </span>
          </div>

          <p className="section-copy">
            Load an existing vault by ID or jump into one from the local history tied to this
            browser and wallet.
          </p>

          <div className="row">
            <input
              value={vaultInput}
              onChange={(event) => setVaultInput(event.target.value)}
              placeholder="Vault id"
            />
            <button className="ghost" onClick={() => void loadVaultByInput()}>
              Load
            </button>
          </div>

          <div className="vault-tags">
            {knownVaultIds.length ? (
              knownVaultIds.map((value) => (
                <button
                  key={value}
                  className="tag"
                  onClick={() => {
                    setVaultInput(value);
                    void loadVaultByInput();
                  }}
                >
                  #{value}
                </button>
              ))
            ) : (
              <span className="muted">No local vault history yet.</span>
            )}
          </div>
        </article>
      </section>

      {error ? <section className="banner error">{error}</section> : null}
      {notice ? <section className="banner notice">{notice}</section> : null}

      {vault ? (
        <section className="dashboard-grid">
          <article className="panel command-center">
            <div className="panel-head">
              <div>
                <p className="eyebrow">Vault #{vault.vaultId.toString()}</p>
                <h2>Command center</h2>
              </div>
              <span className={clsx("status", currentStatus.toLowerCase())}>{currentStatus}</span>
            </div>

            <div className="identity-bar">
              <div>
                <span className="eyebrow">Owner</span>
                <strong>{shortAddress(vault.owner)}</strong>
                <span className="muted">{vault.owner}</span>
              </div>
              <div>
                <span className="eyebrow">Heir</span>
                <strong>{shortAddress(vault.heir)}</strong>
                <span className="muted">{vault.heir}</span>
              </div>
              <div>
                <span className="eyebrow">Your role</span>
                <strong>{ownerRole ? "Owner" : heirRole ? "Heir" : "Observer"}</strong>
                <span className="muted">Derived from the connected wallet</span>
              </div>
            </div>

            <div className="stats stats-wide">
              <MetricCard
                label="Claim window"
                value={formatCountdown(vault.deadlineSec)}
                caption={formatDateFromSec(vault.deadlineSec)}
              />
              <MetricCard
                label="Heartbeat"
                value={formatDateFromSec(vault.lastHeartbeatSec)}
                caption={`${vault.heartbeatIntervalSec.toString()} sec interval`}
              />
              <MetricCard
                label="Created"
                value={formatDateFromSec(vault.createdAtSec)}
                caption="Vault creation timestamp"
              />
              <MetricCard
                label="Network"
                value={appEnv.networkLabel}
                caption="Live OP_NET environment"
              />
            </div>

            <div className="action-columns">
              <div className="action-group">
                <div className="action-group-head">
                  <p className="eyebrow">Owner actions</p>
                  <h3>Keep the vault active</h3>
                </div>
                <div className="actions">
                  <button
                    disabled={!canTransact}
                    onClick={() =>
                      withAction("heartbeat", async () => {
                        if (!walletAddress || !signer) {
                          return;
                        }
                        const receipt = await submitHeartbeat({
                          sender: walletAddress,
                          signer,
                          vaultId: vault.vaultId
                        });
                        setNotice(`Heartbeat tx: ${receipt.transactionId}`);
                        setVault(await readVault(vault.vaultId));
                      })
                    }
                  >
                    {busy === "heartbeat" ? "Sending..." : "Send heartbeat"}
                  </button>

                  <button
                    className="ghost"
                    disabled={!canTransact}
                    onClick={() =>
                      withAction("refresh", async () => {
                        if (!walletAddress || !signer) {
                          return;
                        }
                        const receipt = await submitRefresh({
                          sender: walletAddress,
                          signer,
                          vaultId: vault.vaultId
                        });
                        setNotice(`Refresh tx: ${receipt.transactionId}`);
                        setVault(await readVault(vault.vaultId));
                      })
                    }
                  >
                    {busy === "refresh" ? "Sending..." : "Refresh status"}
                  </button>

                  <button
                    className="danger"
                    disabled={!canTransact}
                    onClick={() =>
                      withAction("emergency", async () => {
                        if (!walletAddress || !signer) {
                          return;
                        }
                        const receipt = await submitEmergency({
                          sender: walletAddress,
                          signer,
                          vaultId: vault.vaultId
                        });
                        setNotice(`Emergency tx: ${receipt.transactionId}`);
                        setVault(await readVault(vault.vaultId));
                      })
                    }
                  >
                    {busy === "emergency" ? "Sending..." : "Emergency freeze"}
                  </button>
                </div>
              </div>

              <div className="action-group action-group-note">
                <div className="action-group-head">
                  <p className="eyebrow">Execution model</p>
                  <h3>How this vault behaves</h3>
                </div>
                <ul className="protocol-list">
                  <li>Owner keeps inheritance locked by sending heartbeats before the deadline.</li>
                  <li>Heir claims after the vault becomes claimable or emergency state is reached.</li>
                  <li>BTC and OP_20 balances are tracked against the configured custody address.</li>
                </ul>
              </div>
            </div>
          </article>

          <article className="panel asset-panel">
            <div className="panel-head">
              <div>
                <p className="eyebrow">Balances</p>
                <h2>Asset monitor</h2>
              </div>
              <span className="chip">BTC + OP_20</span>
            </div>

            <div className="deposit-card">
              <span className="eyebrow">Contract / vault address</span>
              <strong>{appEnv.contractAddress}</strong>
              <span className="muted">
                Send BTC or supported OP_20 assets to the configured vault custody address used by
                your contract deployment flow.
              </span>
            </div>

            <div className="asset-row">
              <span>BTC confirmed</span>
              <strong>{btcBalance == null ? "Loading..." : formatBtcSats(btcBalance)}</strong>
            </div>
            <div className="asset-row">
              <span>BTC pending</span>
              <strong>{btcPending == null ? "Loading..." : formatBtcSats(btcPending)}</strong>
            </div>

            <div className="token-box">
              <div className="eyebrow">Configured OP_20 token contracts</div>
              {knownTokenIds.length ? (
                knownTokenIds.map((tokenId) => <code key={tokenId}>{tokenId}</code>)
              ) : (
                <span className="muted">Set `NEXT_PUBLIC_OP20_TOKENS` to show supported tokens.</span>
              )}
            </div>

            <div className="op20-list">
              {op20Balances.length ? (
                op20Balances.map((item) => (
                  <div key={item.tokenId} className="asset-row">
                    <span>{item.symbol ?? item.tokenId}</span>
                    <strong>{item.error ? item.error : item.balance ?? "0"}</strong>
                  </div>
                ))
              ) : (
                <div className="muted">No OP_20 balances loaded.</div>
              )}
            </div>
          </article>

          <article className="panel claim-panel">
            <div className="panel-head">
              <div>
                <p className="eyebrow">Heir flow</p>
                <h2>Claim BTC</h2>
              </div>
              <span className="chip accent">Heir only</span>
            </div>

            <p className="section-copy">
              Submit the destination address for BTC release once the vault becomes claimable.
            </p>

            <label>
              Destination address
              <input
                value={claimTo}
                onChange={(event) => setClaimTo(event.target.value)}
                placeholder="tb1..."
              />
            </label>

            <button
              disabled={!canTransact || !claimTo}
              onClick={() =>
                withAction("claim-btc", async () => {
                  if (!walletAddress || !signer) {
                    return;
                  }
                  const receipt = await submitClaimBtc({
                    sender: walletAddress,
                    signer,
                    vaultId: vault.vaultId,
                    to: claimTo
                  });
                  setNotice(`BTC claim tx: ${receipt.transactionId}`);
                })
              }
            >
              {busy === "claim-btc" ? "Sending..." : "Claim BTC"}
            </button>
          </article>

          <article className="panel claim-panel">
            <div className="panel-head">
              <div>
                <p className="eyebrow">Heir flow</p>
                <h2>Claim OP_20</h2>
              </div>
              <span className="chip accent">Heir only</span>
            </div>

            <p className="section-copy">
              Select a supported token contract and amount to transfer to the connected heir wallet.
            </p>

            <label>
              Token contract
              <select value={op20TokenId} onChange={(event) => setOp20TokenId(event.target.value)}>
                {knownTokenIds.map((tokenId) => (
                  <option key={tokenId} value={tokenId}>
                    {tokenId}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Amount
              <input
                value={op20Amount}
                onChange={(event) => setOp20Amount(event.target.value)}
                placeholder="100000000"
              />
            </label>

            <button
              disabled={!canTransact || !op20TokenId}
              onClick={() =>
                withAction("claim-op20", async () => {
                  if (!walletAddress || !signer) {
                    return;
                  }
                  const receipt = await submitClaimOp20({
                    sender: walletAddress,
                    signer,
                    vaultId: vault.vaultId,
                    tokenId: op20TokenId,
                    to: walletAddress,
                    amount: BigInt(op20Amount || "0")
                  });
                  setNotice(`OP_20 claim tx: ${receipt.transactionId}`);
                })
              }
            >
              {busy === "claim-op20" ? "Sending..." : "Claim OP_20"}
            </button>
          </article>
        </section>
      ) : (
        <section className="empty-state">
          <div className="empty-panel">
            <p className="eyebrow">No vault selected</p>
            <h2>Open a vault to enter the command center</h2>
            <p className="section-copy">
              Create a new vault or load an existing one by ID. Once loaded, the dashboard will
              show deadlines, balances, and owner/heir actions.
            </p>
          </div>
        </section>
      )}
    </main>
  );
}
