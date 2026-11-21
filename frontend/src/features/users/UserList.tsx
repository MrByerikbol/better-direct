import { useEffect, useState } from "react";
import Add from "@mui/icons-material/Add";
import { Alert, Button, Paper, Stack, TablePagination, Typography } from "@mui/material";
import { UserFilters } from "./UserFilters";
import { UserGrid } from "./UserGrid";
import { UserEditor } from "./UserEditor";
import { DeleteUserDialog } from "./DeleteUserDialog";
import { listUsers, UserApiError } from "./user-api";
import type { User, UserQuery } from "./user-api";

interface UserListProps {
  accessToken: string;
  onSessionExpired: () => void;
}

export function UserList({ accessToken, onSessionExpired }: UserListProps) {
  const [query, setQuery] = useState<UserQuery>({ search: "", role: "", page: 1, pageSize: 20 });
  const [items, setItems] = useState<User[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [editor, setEditor] = useState<{ user?: User }>();
  const [deletion, setDeletion] = useState<User>();

  function refresh() {
    setEditor(undefined);
    setDeletion(undefined);
    setAttempt(current => current + 1);
  }

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    listUsers(accessToken, query, controller.signal)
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
        if (cause instanceof UserApiError && cause.status === 401) {
          onSessionExpired();
          return;
        }
        setError(cause instanceof UserApiError ? cause.message : "Could not load users. Please try again.");
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [accessToken, query, attempt, onSessionExpired]);

  return (
    <Stack spacing={2.5}>
      <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center" }}>
        <Typography component="h1" variant="h4" sx={{ fontWeight: 750, letterSpacing: "-0.04em" }}>Users</Typography>
        <Button variant="contained" startIcon={<Add />} onClick={() => setEditor({})}>Create user</Button>
      </Stack>
      <Paper variant="outlined" sx={{ overflow: "hidden" }}>
        <UserFilters role={query.role}
          onSearch={search => setQuery(current => ({ ...current, search, page: 1 }))}
          onRoleChange={role => setQuery(current => ({ ...current, role, page: 1 }))} />
        {error ? (
          <Alert severity="error" sx={{ m: 2.5 }} action={<Button color="inherit" onClick={() => setAttempt(current => current + 1)}>Retry</Button>}>
            {error}
          </Alert>
        ) : (
          <>
            <UserGrid items={items} loading={loading} onEdit={user => setEditor({ user })} onDelete={setDeletion} />
            <TablePagination component="div" count={total}
              page={Math.min(query.page - 1, Math.max(0, Math.ceil(total / query.pageSize) - 1))}
              rowsPerPage={query.pageSize} rowsPerPageOptions={[10, 20, 50, 100]}
              onPageChange={(_, page) => setQuery(current => ({ ...current, page: page + 1 }))}
              onRowsPerPageChange={event => setQuery(current => ({ ...current, page: 1, pageSize: Number(event.target.value) }))}
              slotProps={{ actions: { nextButton: { disabled: loading || query.page * query.pageSize >= total }, previousButton: { disabled: loading || query.page <= 1 } } }} />
          </>
        )}
      </Paper>
      {editor && <UserEditor token={accessToken} user={editor.user} onClose={() => setEditor(undefined)} onSaved={refresh} onSessionExpired={onSessionExpired} />}
      {deletion && <DeleteUserDialog token={accessToken} user={deletion} onClose={() => setDeletion(undefined)} onDeleted={refresh} onSessionExpired={onSessionExpired} />}
    </Stack>
  );
}
