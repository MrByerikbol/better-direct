import Add from "@mui/icons-material/Add";
import {
  Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, LinearProgress, Paper, Snackbar, Stack,
  Table, TableBody, TableCell, TableContainer, TableHead, TablePagination, TableRow, TextField, Typography,
} from "@mui/material";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { PriceFilters } from "../price-management/PriceFilters";
import { listContracts } from "../users/contract-api";
import type { ContractOption } from "../users/contract-api";

interface Product {
  id: string;
  sku: string;
  description: string;
  manufacturer: string;
  category: string;
}

interface ProductPage {
  items: Product[];
  total: number;
}

const fields = [
  { key: "sku", label: "SKU", maxLength: 100 },
  { key: "description", label: "Description", maxLength: 500 },
  { key: "manufacturer", label: "Manufacturer", maxLength: 150 },
  { key: "category", label: "Category", maxLength: 150 },
] as const;

async function productRequest(token: string, path: string, onSessionExpired: () => void, options: RequestInit = {}) {
  const response = await fetch(`/api/business/product/${path}`, {
    ...options,
    headers: { Authorization: `Bearer ${token}`, ...(options.body ? { "Content-Type": "application/json" } : {}) },
  });
  if (response.status === 401 && !options.signal?.aborted) onSessionExpired();
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.error ?? "Could not complete the product request.");
  }
  return response;
}

export function ProductList({ accessToken, onSessionExpired }: { accessToken: string; onSessionExpired: () => void }) {
  const [contracts, setContracts] = useState<ContractOption[]>([]);
  const [contractError, setContractError] = useState(false);
  const [query, setQuery] = useState({ search: "", contractId: "", page: 0, pageSize: 20 });
  const [result, setResult] = useState<ProductPage>({ items: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [editing, setEditing] = useState<Product | "new" | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setContractError(false);
    listContracts(accessToken, controller.signal).then(items => {
      if (!controller.signal.aborted) setContracts(items);
    }).catch(() => {
      if (!controller.signal.aborted) setContractError(true);
    });
    return () => controller.abort();
  }, [accessToken, attempt]);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({
      search: query.search, contractId: query.contractId, page: String(query.page + 1), pageSize: String(query.pageSize),
    });
    setLoading(true);
    setError("");
    productRequest(accessToken, `list?${params}`, onSessionExpired, { signal: controller.signal })
      .then(response => response.json() as Promise<ProductPage>)
      .then(data => {
        if (controller.signal.aborted) return;
        const lastPage = Math.max(0, Math.ceil(data.total / query.pageSize) - 1);
        if (query.page > lastPage) setQuery(current => ({ ...current, page: lastPage }));
        setResult(data);
      }).catch((cause: unknown) => {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Could not load products.");
      }).finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [accessToken, onSessionExpired, query, attempt]);

  function openEditor(product: Product | "new") {
    setSaveError("");
    setEditing(product);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing || saving) return;
    const creating = editing === "new";
    const data = Object.fromEntries(new FormData(event.currentTarget));
    setSaving(true);
    setSaveError("");
    try {
      await productRequest(accessToken, creating ? "create" : "update", onSessionExpired, {
        method: creating ? "POST" : "PUT",
        body: JSON.stringify(creating ? data : { ...data, id: editing.id }),
      });
      setEditing(null);
      setNotice(creating ? "Product added." : "Product updated.");
      setAttempt(current => current + 1);
    } catch (cause) {
      setSaveError(cause instanceof Error ? cause.message : "Could not save product.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Stack spacing={2.5}>
      <Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between", gap: 1 }}>
        <Typography component="h1" variant="h4" sx={{ fontWeight: 750 }}>Products</Typography>
        <Button variant="contained" startIcon={<Add />} onClick={() => openEditor("new")}>Add product</Button>
      </Stack>
      {contractError && <Alert severity="warning" action={<Button color="inherit" onClick={() => setAttempt(current => current + 1)}>Retry</Button>}>
        Could not load the contract filter.
      </Alert>}
      <Paper variant="outlined">
        <PriceFilters contracts={contracts} contractId={query.contractId}
          onSearch={search => setQuery(current => ({ ...current, search, page: 0 }))}
          onContract={contractId => setQuery(current => ({ ...current, contractId, page: 0 }))} />
        {loading && <LinearProgress aria-label="Loading products" />}
        {error ? <Alert severity="error" action={<Button color="inherit" onClick={() => setAttempt(current => current + 1)}>Retry</Button>}>{error}</Alert> : (
          <TableContainer aria-busy={loading}>
            <Table size="small" aria-label="Product catalog">
              <TableHead sx={{ bgcolor: "#edf4ef" }}>
                <TableRow>
                  {fields.map(({ key, label }) => <TableCell key={key} scope="col">{label}</TableCell>)}
                  <TableCell scope="col" align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {!loading && result.items.map(product => (
                  <TableRow key={product.id} hover>
                    <TableCell component="th" scope="row" sx={{ fontWeight: 700 }}>{product.sku}</TableCell>
                    <TableCell>{product.description}</TableCell>
                    <TableCell>{product.manufacturer}</TableCell>
                    <TableCell>{product.category}</TableCell>
                    <TableCell align="right"><Button size="small" aria-label={`Edit ${product.sku}`} onClick={() => openEditor(product)}>Edit</Button></TableCell>
                  </TableRow>
                ))}
                {!loading && !result.items.length && (
                  <TableRow><TableCell colSpan={5} align="center">No products match these filters.</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
        )}
        <TablePagination component="div" count={result.total} page={Math.min(query.page, Math.max(0, Math.ceil(result.total / query.pageSize) - 1))}
          rowsPerPage={query.pageSize} rowsPerPageOptions={[10, 20, 50, 100]}
          onPageChange={(_, page) => setQuery(current => ({ ...current, page }))}
          onRowsPerPageChange={event => setQuery(current => ({ ...current, page: 0, pageSize: Number(event.target.value) }))} />
      </Paper>
      {editing && (
        <Dialog open onClose={saving ? undefined : () => setEditing(null)} fullWidth maxWidth="sm" aria-labelledby="product-editor-heading">
          <DialogTitle id="product-editor-heading">{editing === "new" ? "Add product" : "Edit product"}</DialogTitle>
          <form onSubmit={save}>
            <DialogContent>
              <Stack spacing={2}>
                {saveError && <Alert severity="error">{saveError}</Alert>}
                {fields.map(({ key, label, maxLength }) => (
                  <TextField key={key} name={key} label={label} disabled={saving} required autoFocus={key === "sku"}
                    defaultValue={editing === "new" ? "" : editing[key]} slotProps={{ htmlInput: { maxLength } }} />
                ))}
              </Stack>
            </DialogContent>
            <DialogActions>
              <Button disabled={saving} onClick={() => setEditing(null)}>Cancel</Button>
              <Button disabled={saving} variant="contained" type="submit">{saving ? "Saving…" : "Save product"}</Button>
            </DialogActions>
          </form>
        </Dialog>
      )}
      <Snackbar open={Boolean(notice)} message={notice} autoHideDuration={4500} onClose={() => setNotice("")} />
    </Stack>
  );
}
