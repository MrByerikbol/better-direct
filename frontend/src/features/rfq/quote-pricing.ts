import { parseDollars } from "../price-management/price-format";
import type { SellerQuote } from "./rfq-api";

export type QuoteProduct = SellerQuote["products"][number];
export type PricingMode = "sell" | "margin" | "markup";
export interface PricingFields { cost: string; mode: PricingMode; value: string }

export function centsOrNull(value: string): number | null {
  try {
    return parseDollars(value);
  } catch {
    return null;
  }
}

export function sellFromPricing(fields: PricingFields): number | null {
  if (fields.mode === "sell") return centsOrNull(fields.value);
  const cost = centsOrNull(fields.cost);
  const match = /^(-?)(\d{0,12})(?:\.(\d{1,4}))?$/.exec(fields.value.trim());
  if (cost === null || cost === 0 || !match || (!match[2] && !match[3])) return null;
  const rate = BigInt((match[2] || "0") + (match[3] ?? "").padEnd(4, "0")) * (match[1] ? -1n : 1n);
  const full = 1_000_000n;
  const numerator = BigInt(cost) * (fields.mode === "margin" ? full : full + rate);
  const denominator = fields.mode === "margin" ? full - rate : full;
  if (numerator < 0n || denominator <= 0n) return null;
  const rounded = Number((numerator + denominator / 2n) / denominator);
  return Number.isSafeInteger(rounded) ? rounded : null;
}

export function comparison(sell: number | null, reference: number | null): string {
  if (sell === null || reference === null) return "—";
  if (sell === reference) return "At price";
  if (reference === 0) return "Above";
  return `${formatRate(Math.abs(reference - sell), reference)} ${sell < reference ? "below" : "above"}`;
}

export function suggestedPrice(product: QuoteProduct): number | null {
  const ceiling = product.currentCeilingPriceCents;
  if (ceiling === null) return null;
  return Math.min(ceiling, product.currentListPriceCents ?? ceiling);
}

export function formatRate(profit: number | bigint | null, denominator: number | bigint | null): string {
  if (profit === null || denominator === null || Number(denominator) === 0) return "—";
  return new Intl.NumberFormat("en-US", { style: "percent", maximumFractionDigits: 1 })
    .format(Number(profit) / Number(denominator));
}

export function formatTotal(cents: bigint): string {
  const amount = cents < 0n ? -cents : cents;
  return `${cents < 0n ? "−" : ""}$${(amount / 100n).toLocaleString("en-US")}.${String(amount % 100n).padStart(2, "0")}`;
}
