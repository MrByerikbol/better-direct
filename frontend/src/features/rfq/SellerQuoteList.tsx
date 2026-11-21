import { useEffect, useState } from "react";
import { Alert, Box, Button, LinearProgress, Paper, Snackbar, Stack, TablePagination, Typography } from "@mui/material";
import { CreateQuoteDialog } from "./CreateQuoteDialog";
import { AssignQuoteDialog } from "./AssignQuoteDialog";
import { QuoteRevisionHistory } from "./QuoteRevisionHistory";
import { RfqFilterBar } from "./RfqFilterBar";
import { SellerQuoteGrid } from "./SellerQuoteGrid";
import { SellerQuoteDetails } from "./SellerQuoteDetails";
import { SalesQuoteStatistics } from "./SalesQuoteStatistics";
import { listContracts } from "../users/contract-api";
import { listProgramContracts, listProgramQuotes, listSalesQuotes, listSellerQuoteContracts, listSellerQuotes, RfqApiError } from "./rfq-api";
import type { RfqQuery, SalesQuoteSummary, SellerQuote } from "./rfq-api";

interface SellerQuoteListProps {
  accessToken: string;
  onSessionExpired: () => void;
  sales?: boolean;
  program?: boolean;
}

export function SellerQuoteList({ accessToken, onSessionExpired, sales = false, program = false }: SellerQuoteListProps) {
  const [query, setQuery] = useState<RfqQuery>({ search: "", contractId: "", status: "", page: 1, pageSize: 20 });
  const [result, setResult] = useState<{ items: SellerQuote[]; total: number; summary?: SalesQuoteSummary }>({ items: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [selected, setSelected] = useState<SellerQuote>();
  const [pricing, setPricing] = useState<SellerQuote>();
  const [notice, setNotice] = useState("");
  const [historyId, setHistoryId] = useState<string>();
  const [assigning, setAssigning] = useState<SellerQuote>();
  const [contracts, setContracts] = useState<SellerQuote["contract"][]>([]);
  const [assignedContractIds, setAssignedContractIds] = useState<string[]>([]);
  const [contractError, setContractError] = useState(false);
  const [contractAttempt, setContractAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setContractError(false);
    const loadContracts = sales ? listContracts : listSellerQuoteContracts;
    const pendingContracts = program
      ? listProgramContracts(accessToken, controller.signal)
      : loadContracts(accessToken, controller.signal).then(items => ({ items, assignedContractIds: [] }));
    pendingContracts.then(({ items, assignedContractIds }) => {
      if (!controller.signal.aborted) {
        setContracts(items);
        setAssignedContractIds(assignedContractIds);
      }
    }).catch(() => {
      if (!controller.signal.aborted) setContractError(true);
    });
    return () => controller.abort();
  }, [accessToken, contractAttempt, sales, program]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    const loadQuotes = program ? listProgramQuotes : sales ? listSalesQuotes : listSellerQuotes;
    loadQuotes(accessToken, query, controller.signal).then(data => {
      if (controller.signal.aborted) return;
      const lastPage = Math.max(1, Math.ceil(data.total / query.pageSize));
      if (query.page > lastPage) setQuery(current => ({ ...current, page: lastPage }));
      else setResult(data);
    }).catch((cause: unknown) => {
      if (controller.signal.aborted) return;
      if (cause instanceof RfqApiError && cause.status === 401) onSessionExpired();
      else setError(cause instanceof RfqApiError ? cause.message : "Could not load quotes. Please try again.");
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [accessToken, onSessionExpired, query, attempt, sales, program]);

  return (
    <Stack spacing={2.5}>
      <Typography component="h1" variant="h4" sx={{ fontWeight: 750, letterSpacing: "-0.04em" }}>{program ? "Manage quote" : sales ? "Controll" : "Quotes"}</Typography>
      {sales && result.summary && !error && <SalesQuoteStatistics summary={result.summary} />}
      {contractError && <Alert severity="warning" action={<Button color="inherit" onClick={() => setContractAttempt(current => current + 1)}>Retry</Button>}>
        Could not load the contract filter.
      </Alert>}
      <Paper variant="outlined" sx={{ overflow: "hidden" }}>
        <RfqFilterBar contracts={contracts} showAssignment={program} onApply={filters => setQuery(current => ({ ...current, ...filters, page: 1 }))} />
        {error ? (
          <Alert severity="error" sx={{ m: 2.5 }} action={<Button color="inherit" onClick={() => setAttempt(current => current + 1)}>Retry</Button>}>
            {error}
          </Alert>
        ) : (
          <>
            <Box sx={{ height: 4 }}>{loading && <LinearProgress aria-label="Loading quotes" />}</Box>
            <SellerQuoteGrid items={result.items} loading={loading} filtered={Boolean(query.search || query.contractId || query.status || query.assignment)}
              onDetails={setSelected} onCreateQuote={sales || program ? undefined : setPricing} onHistory={program ? undefined : setHistoryId}
              onAssign={program ? setAssigning : undefined} assignableContractIds={assignedContractIds} sales={sales} />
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
      {selected && <SellerQuoteDetails quote={selected} onClose={() => setSelected(undefined)} />}
      {assigning && <AssignQuoteDialog quote={assigning} token={accessToken} onSessionExpired={onSessionExpired}
        onClose={() => {
          setAssigning(undefined);
          setAttempt(current => current + 1);
        }}
        onAssigned={rep => {
          setAssigning(undefined);
          setNotice(`Quote assigned to ${rep.name}`);
          setAttempt(current => current + 1);
        }} />}
      {historyId && <QuoteRevisionHistory quoteId={historyId} token={accessToken} onClose={() => setHistoryId(undefined)}
        onSessionExpired={onSessionExpired} sales={sales} />}
      {pricing && <CreateQuoteDialog quote={pricing} token={accessToken} onClose={() => {
        setPricing(undefined);
        setAttempt(current => current + 1);
      }} onSessionExpired={onSessionExpired} onSaved={(id, status) => {
          setPricing(undefined);
          setNotice(status === "Submitted" ? `Quote ${id} submitted` : "Draft saved");
          setAttempt(current => current + 1);
        }} />}
      <Snackbar open={Boolean(notice)} autoHideDuration={4500} onClose={() => setNotice("")} message={notice} />
    </Stack>
  );
}
