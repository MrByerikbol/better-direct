export async function listRoles(token: string, signal: AbortSignal): Promise<string[]> {
  const response = await fetch("/api/core/role/list", {
    headers: { Authorization: `Bearer ${token}` },
    signal,
  });
  if (!response.ok) throw new Error("Could not load roles.");
  const { items } = await response.json() as { items: { name: string }[] };
  return items.map(role => role.name);
}
