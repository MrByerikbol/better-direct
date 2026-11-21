import { useEffect, useState } from "react";
import { Alert, Button, Paper, Stack, TablePagination, Typography } from "@mui/material";
import { OrganizationFilters } from "./OrganizationFilters";
import { OrganizationGrid } from "./OrganizationGrid";
import { listOrganizations, OrganizationApiError } from "./organization-api";
import type { Organization, OrganizationQuery } from "./organization-api";

interface OrganizationListProps {
  accessToken: string;
  onSessionExpired: () => void;
}

export function OrganizationList({ accessToken, onSessionExpired }: OrganizationListProps) {
  const [query, setQuery] = useState<OrganizationQuery>({ search: "", type: "", page: 1, pageSize: 20 });
  const [items, setItems] = useState<Organization[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    listOrganizations(accessToken, query, controller.signal)
      .then(result => {
        if (controller.signal.aborted) return;
        const lastPage = Math.max(1, Math.ceil(result.total / query.pageSize));
        if (query.page > lastPage) {
          setQuery(current => ({ ...current, page: lastPage }));
          return;
        }
        setItems(result.items);
        setTotal(result.total);
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        if (cause instanceof OrganizationApiError && cause.status === 401) {
          onSessionExpired();
          return;
        }
        setError(cause instanceof OrganizationApiError ? cause.message : "Could not load organizations. Please try again.");
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [accessToken, query, attempt, onSessionExpired]);

  return (
    <Stack spacing={2.5}>
      <Typography component="h1" variant="h4" sx={{ fontWeight: 750, letterSpacing: "-0.04em" }}>Organization list</Typography>
      <Paper variant="outlined" sx={{ overflow: "hidden" }}>
        <OrganizationFilters type={query.type}
          onSearch={search => setQuery(current => ({ ...current, search, page: 1 }))}
          onTypeChange={type => setQuery(current => ({ ...current, type, page: 1 }))} />
        {error ? (
          <Alert severity="error" sx={{ m: 2.5 }} action={<Button color="inherit" onClick={() => setAttempt(current => current + 1)}>Retry</Button>}>
            {error}
          </Alert>
        ) : (
          <>
            <OrganizationGrid items={items} loading={loading} />
            <TablePagination component="div" count={total}
              page={Math.min(query.page - 1, Math.max(0, Math.ceil(total / query.pageSize) - 1))}
              rowsPerPage={query.pageSize} rowsPerPageOptions={[10, 20, 50, 100]}
              onPageChange={(_, page) => setQuery(current => ({ ...current, page: page + 1 }))}
              onRowsPerPageChange={event => setQuery(current => ({ ...current, page: 1, pageSize: Number(event.target.value) }))}
              slotProps={{ actions: { nextButton: { disabled: loading || query.page * query.pageSize >= total }, previousButton: { disabled: loading || query.page <= 1 } } }} />
          </>
        )}
      </Paper>
    </Stack>
  );
}
