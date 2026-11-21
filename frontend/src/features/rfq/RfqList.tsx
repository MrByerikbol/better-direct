import { useEffect, useState } from "react";
import Add from "@mui/icons-material/Add";
import { Alert, Box, Button, LinearProgress, Paper, Snackbar, Stack, TablePagination, Typography } from "@mui/material";
import { listContracts } from "../users/contract-api";
import { CreateRfqDialog } from "./CreateRfqDialog";
import { RfqFilterBar } from "./RfqFilterBar";
import { RfqGrid } from "./RfqGrid";
import { RfqProductsDialog } from "./RfqProductsDialog";
import { listRfqs, RfqApiError } from "./rfq-api";
import type { Rfq, RfqQuery } from "./rfq-api";

interface RfqListProps {
  accessToken: string;
  onSessionExpired: () => void;
}

export function RfqList({ accessToken, onSessionExpired }: RfqListProps) {
  const [query, setQuery] = useState<RfqQuery>({ search: "", contractId: "", status: "", page: 1, pageSize: 20 });
  const [result, setResult] = useState<{ items: Rfq[]; total: number }>({ items: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [selected, setSelected] = useState<Rfq>();
  const [contracts, setContracts] = useState<Rfq["contract"][]>([]);
  const [contractError, setContractError] = useState(false);
  const [contractAttempt, setContractAttempt] = useState(0);
  const [creating, setCreating] = useState(false);
  const [notice, setNotice] = useState("");
  const [filterVersion, setFilterVersion] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setContractError(false);
    listContracts(accessToken, controller.signal).then(items => {
      if (!controller.signal.aborted) setContracts(items);
    }).catch(() => {
      if (!controller.signal.aborted) setContractError(true);
    });
    return () => controller.abort();
  }, [accessToken, contractAttempt]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    listRfqs(accessToken, query, controller.signal).then(data => {
      if (controller.signal.aborted) return;
      const lastPage = Math.max(1, Math.ceil(data.total / query.pageSize));
      if (query.page > lastPage) setQuery(current => ({ ...current, page: lastPage }));
      else setResult(data);
    }).catch((cause: unknown) => {
      if (controller.signal.aborted) return;
      if (cause instanceof RfqApiError && cause.status === 401) onSessionExpired();
      else setError(cause instanceof RfqApiError ? cause.message : "Could not load RFQs. Please try again.");
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [accessToken, onSessionExpired, query, attempt]);

  function created(id: string) {
    setCreating(false);
    setNotice(`Created ${id}`);
    setFilterVersion(current => current + 1);
    setQuery(current => ({ ...current, search: "", contractId: "", status: "", page: 1 }));
  }

  return (
    <Stack spacing={2.5}>
      <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", justifyContent: "space-between" }}>
        <Typography component="h1" variant="h4" sx={{ fontWeight: 750, letterSpacing: "-0.04em" }}>RFQ list</Typography>
        <Button variant="contained" startIcon={<Add />} onClick={() => setCreating(true)}>Create new RFQ</Button>
      </Stack>
      {contractError && <Alert severity="warning" action={<Button color="inherit" onClick={() => setContractAttempt(current => current + 1)}>Retry</Button>}>
        Could not load the contract filter.
      </Alert>}
      <Paper variant="outlined" sx={{ overflow: "hidden" }}>
        <RfqFilterBar key={filterVersion} contracts={contracts} onApply={filters => setQuery(current => ({ ...current, ...filters, page: 1 }))} />
        {error ? (
          <Alert severity="error" sx={{ m: 2.5 }} action={<Button color="inherit" onClick={() => setAttempt(current => current + 1)}>Retry</Button>}>
            {error}
          </Alert>
        ) : (
          <>
            <Box sx={{ height: 4 }}>{loading && <LinearProgress aria-label="Loading RFQs" />}</Box>
            <RfqGrid items={result.items} loading={loading} filtered={Boolean(query.search || query.contractId || query.status)} onDetails={setSelected} />
            <TablePagination component="div" count={result.total}
              page={Math.min(query.page - 1, Math.max(0, Math.ceil(result.total / query.pageSize) - 1))}
              rowsPerPage={query.pageSize} rowsPerPageOptions={[10, 20, 50, 100]}
              onPageChange={(_, page) => setQuery(current => ({ ...current, page: page + 1 }))}
              onRowsPerPageChange={event => setQuery(current => ({ ...current, page: 1, pageSize: Number(event.target.value) }))}
              slotProps={{ actions: {
                nextButton: { disabled: loading || query.page * query.pageSize >= result.total },
                previousButton: { disabled: loading || query.page <= 1 },
              } }} />
          </>
        )}
      </Paper>
      {selected && <RfqProductsDialog rfq={selected} token={accessToken} onSessionExpired={onSessionExpired}
        onClose={() => {
          setSelected(undefined);
          if (selected.canDecide) setAttempt(current => current + 1);
        }}
        onDecided={status => {
          setSelected(undefined);
          setNotice(status === "Won" ? "Quote confirmed" : "Quote declined");
          setAttempt(current => current + 1);
        }} />}
      {creating && <CreateRfqDialog token={accessToken} onClose={() => setCreating(false)} onCreated={created} onSessionExpired={onSessionExpired} />}
      <Snackbar open={Boolean(notice)} autoHideDuration={4500} onClose={() => setNotice("")} message={notice} />
    </Stack>
  );
}
