export interface PriceKey {
  contractId: string;
  productId: string;
}

export interface ManagedPrice extends PriceKey {
  listPriceCents: number | null;
  ceilingPriceCents: number;
}

export interface ManagedPriceListItem extends ManagedPrice {
  contractCode: string;
  contractName: string;
  sku: string;
  description: string;
  manufacturer: string;
  category: string;
}

export interface PriceOptions {
  contracts: { id: string; code: string; name: string }[];
  products: { id: string; sku: string; description: string }[];
}
