export function shortAddress(value: string, size = 8) {
  if (value.length <= size * 2) {
    return value;
  }
  return `${value.slice(0, size)}...${value.slice(-size)}`;
}

export function formatBtcSats(value: number) {
  return `${value.toLocaleString("en-US")} sats`;
}

export function formatDateFromSec(value: bigint) {
  return new Date(Number(value) * 1000).toLocaleString();
}

export function formatCountdown(targetSec: bigint) {
  const seconds = Math.max(0, Number(targetSec) - Math.floor(Date.now() / 1000));
  if (seconds === 0) {
    return "Claim window open";
  }
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remSeconds = seconds % 60;
  return hours > 0 ? `${hours}h ${minutes}m ${remSeconds}s` : `${minutes}m ${remSeconds}s`;
}
