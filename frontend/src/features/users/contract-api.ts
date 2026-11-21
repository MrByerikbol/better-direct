export interface ContractOption {
  id: string;
  code: string;
  name: string;
}

export async function listContracts(token: string, signal: AbortSignal): Promise<ContractOption[]> {
  const response = await fetch("/api/business/contract/list", {
    headers: { Authorization: `Bearer ${token}` },
    signal,
  });
  if (!response.ok) throw new Error("Could not load contracts.");
  const { items } = await response.json() as { items: ContractOption[] };
  return items;
}
