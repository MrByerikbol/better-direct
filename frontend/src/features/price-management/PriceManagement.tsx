import Add from "@mui/icons-material/Add";
import { useEffect, useState } from "react";
import {
  Alert, Box, Button, LinearProgress, Paper, Snackbar, Stack, Table, TableBody,
  TableCell, TableContainer, TableHead, TablePagination, TableRow, Typography,
} from "@mui/material";
import { AddPriceDialog } from "./AddPriceDialog";
import { DeletePriceDialog, ProductDetailsDialog } from "./PriceDialogs";
import { PriceFilters } from "./PriceFilters";
import { PriceGridRow } from "./PriceGridRow";
import { getPriceOptions, listPrices, PriceApiError } from "./price-api";
import type { PriceOptions, PriceQuery, PriceRow } from "./price-api";

interface PriceManagementProps {
  accessToken: string;
  onSessionExpired: () => void;
}

type PriceDialog = { type: "add" } | { type: "details" | "delete"; row: PriceRow };

export function PriceManagement({ accessToken, onSessionExpired }: PriceManagementProps) {
  const [query, setQuery] = useState<PriceQuery>({ search: "", contractId: "", page: 1, pageSize: 20 });
  const [result, setResult] = useState<{ items: PriceRow[]; total: number }>({ items: [], total: 0 });
  const [options, setOptions] = useState<PriceOptions>();
  const [optionsError, setOptionsError] = useState("");
  const [optionsAttempt, setOptionsAttempt] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [dialog, setDialog] = useState<PriceDialog>();
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setOptionsError("");
    getPriceOptions(accessToken, controller.signal).then(data => {
      if (!controller.signal.aborted) setOptions(data);
    }).catch((cause: unknown) => {
      if (controller.signal.aborted) return;
      if (cause instanceof PriceApiError && cause.status === 401) onSessionExpired();
      else setOptionsError("Could not load contract and product options.");
    });
    return () => controller.abort();
  }, [accessToken, onSessionExpired, optionsAttempt]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    listPrices(accessToken, query, controller.signal).then(data => {
      if (controller.signal.aborted) return;
      const lastPage = Math.max(1, Math.ceil(data.total / query.pageSize));
      if (query.page > lastPage) setQuery(current => ({ ...current, page: lastPage }));
      else setResult(data);
    }).catch((cause: unknown) => {
      if (controller.signal.aborted) return;
      if (cause instanceof PriceApiError && cause.status === 401) onSessionExpired();
      else setError(cause instanceof PriceApiError ? cause.message : "Could not load prices.");
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [accessToken, onSessionExpired, query, refresh]);

  function changed(message: string) {
    setDialog(undefined);
    setNotice(message);
    setRefresh(current => current + 1);
  }

  const closeDialog = () => setDialog(undefined);
  return (
    <Stack spacing={2.5}>
      <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", justifyContent: "space-between" }}>
        <Typography component="h1" variant="h4" sx={{ fontWeight: 750, letterSpacing: "-0.04em" }}>Price management</Typography>
        <Button variant="contained" startIcon={<Add />} disabled={!options} onClick={() => setDialog({ type: "add" })}>Add price</Button>
      </Stack>
      {optionsError && <Alert severity="warning" action={<Button color="inherit" onClick={() => setOptionsAttempt(current => current + 1)}>Retry</Button>}>{optionsError}</Alert>}
      <Paper variant="outlined" sx={{ overflow: "hidden" }}>
        <PriceFilters contracts={options?.contracts ?? []} contractId={query.contractId}
          onSearch={search => setQuery(current => ({ ...current, search, page: 1 }))}
          onContract={contractId => setQuery(current => ({ ...current, contractId, page: 1 }))} />
        {error ? (
          <Alert severity="error" sx={{ m: 2.5 }} action={<Button color="inherit" onClick={() => setRefresh(current => current + 1)}>Retry</Button>}>{error}</Alert>
        ) : (
          <>
            <Box sx={{ height: 4 }}>{loading && <LinearProgress aria-label="Loading prices" />}</Box>
            <TableContainer aria-busy={loading}>
              <Table aria-label="Contract prices" sx={{ minWidth: 690 }}>
                <TableHead sx={{ bgcolor: "#edf4ef", "& th": { fontWeight: 750 } }}>
                  <TableRow>
                    <TableCell>Product</TableCell><TableCell>Contract</TableCell>
                    <TableCell align="right">List price</TableCell><TableCell align="right">Ceiling price</TableCell>
                    <TableCell align="right">Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {result.items.map(row => <PriceGridRow key={JSON.stringify([row.contractId, row.productId])} row={row} token={accessToken}
                    onDetails={row => setDialog({ type: "details", row })} onDelete={row => setDialog({ type: "delete", row })}
                    onSaved={() => changed("Price updated.")} onSessionExpired={onSessionExpired} />)}
                  {!result.items.length && <TableRow><TableCell colSpan={5} align="center" sx={{ py: 5, color: "text.secondary" }}>
                    {loading ? "Loading prices…" : "No prices found."}
                  </TableCell></TableRow>}
                </TableBody>
              </Table>
            </TableContainer>
            <TablePagination component="div" count={result.total}
              page={Math.min(query.page - 1, Math.max(0, Math.ceil(result.total / query.pageSize) - 1))}
              rowsPerPage={query.pageSize} rowsPerPageOptions={[10, 20, 50, 100]}
              onPageChange={(_, page) => setQuery(current => ({ ...current, page: page + 1 }))}
              onRowsPerPageChange={event => setQuery(current => ({ ...current, page: 1, pageSize: Number(event.target.value) }))}
              slotProps={{ actions: { nextButton: { disabled: loading || query.page * query.pageSize >= result.total }, previousButton: { disabled: loading || query.page <= 1 } } }} />
          </>
        )}
      </Paper>
      {dialog?.type === "add" && options && <AddPriceDialog token={accessToken} options={options} onClose={closeDialog}
        onSaved={() => changed("Price added.")} onSessionExpired={onSessionExpired} />}
      {dialog?.type === "details" && <ProductDetailsDialog row={dialog.row} onClose={closeDialog} />}
      {dialog?.type === "delete" && <DeletePriceDialog row={dialog.row} token={accessToken} onClose={closeDialog}
        onDeleted={() => changed("Price deleted.")} onSessionExpired={onSessionExpired} />}
      <Snackbar open={Boolean(notice)} message={notice} autoHideDuration={3500} onClose={() => setNotice("")} />
    </Stack>
  );
}
