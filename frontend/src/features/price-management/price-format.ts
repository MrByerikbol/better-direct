const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export function formatPrice(cents: number | null): string {
  return cents === null ? "—" : usd.format(cents / 100);
}

export function priceInputValue(cents: number | null): string {
  if (cents === null) return "";
  return `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, "0")}`;
}

export function parseDollars(value: string): number {
  const parts = /^(\d+)(?:\.(\d{1,2}))?$/.exec(value.trim());
  const cents = parts ? Number(parts[1] + (parts[2] ?? "").padEnd(2, "0")) : NaN;
  if (!Number.isSafeInteger(cents)) throw new Error("Enter a dollar amount with up to two decimal places.");
  return cents;
}

export function readPrices(ceiling: string, list: string) {
  return { ceilingPriceCents: parseDollars(ceiling), listPriceCents: list.trim() ? parseDollars(list) : null };
}
