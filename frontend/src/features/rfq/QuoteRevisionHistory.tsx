import { useEffect, useState } from "react";
import { Alert, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, LinearProgress, MenuItem, Paper, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography } from "@mui/material";
import { formatPrice } from "../price-management/price-format";
import { listQuoteRevisions, listSalesQuoteActivity, RfqApiError } from "./rfq-api";
import type { QuoteActivity, QuoteRevision } from "./rfq-api";

interface QuoteRevisionHistoryProps {
  quoteId: string;
  token: string;
  onClose: () => void;
  onSessionExpired: () => void;
  sales?: boolean;
}

export function QuoteRevisionHistory({ quoteId, token, onClose, onSessionExpired, sales = false }: QuoteRevisionHistoryProps) {
  const [items, setItems] = useState<QuoteRevision[]>();
  const [revision, setRevision] = useState<number>();
  const [activity, setActivity] = useState<QuoteActivity[]>([]);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const snapshot = items?.find(item => item.revision === revision) ?? items?.[0];

  useEffect(() => {
    const controller = new AbortController();
    setError("");
    const request = sales ? listSalesQuoteActivity(token, quoteId, controller.signal)
      : listQuoteRevisions(token, quoteId, controller.signal).then(revisions => ({ revisions, activity: [] }));
    request.then(data => {
      if (controller.signal.aborted) return;
      setItems(data.revisions);
      setActivity(data.activity);
    }).catch((cause: unknown) => {
      if (controller.signal.aborted) return;
      if (cause instanceof RfqApiError && cause.status === 401) onSessionExpired();
      else setError(cause instanceof RfqApiError ? cause.message : "Could not load revision history.");
    });
    return () => controller.abort();
  }, [token, quoteId, onSessionExpired, attempt, sales]);

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="md" aria-labelledby="quote-revision-title">
      <DialogTitle id="quote-revision-title">{sales ? "Activity & revisions" : "Revision history"} · {quoteId}</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          {!items && !error && <LinearProgress aria-label="Loading revision history" />}
          {error && <Alert severity="error" action={<Button onClick={() => setAttempt(value => value + 1)}>Retry</Button>}>{error}</Alert>}
          {items?.length === 0 && <Typography color="text.secondary">No draft revisions were recorded for this quote.</Typography>}
          {snapshot && (
            <>
              <TextField select size="small" label="Revision" value={snapshot.revision}
                onChange={event => setRevision(Number(event.target.value))} sx={{ alignSelf: "flex-start", minWidth: 140 }}>
                {items?.map(item => <MenuItem value={item.revision} key={item.revision}>Rev. {item.revision}</MenuItem>)}
              </TextField>
              <RevisionManagers snapshot={snapshot} />
              <TableContainer component={Paper} variant="outlined">
                <Table size="small" aria-label="Saved quote lines" sx={{ minWidth: 620 }}>
                  <TableHead>
                    <TableRow>{["Product", "Qty", "Unit cost", "List price", "Ceiling", "Unit sell price"].map(heading => (
                      <TableCell key={heading}>{heading}</TableCell>
                    ))}</TableRow>
                  </TableHead>
                  <TableBody>
                    {snapshot.products.map(product => (
                      <TableRow key={product.sku}>
                        <TableCell component="th" scope="row">
                          <Typography variant="body2" sx={{ fontWeight: 650 }}>{product.description}</Typography>
                          <Typography variant="caption" color="text.secondary">{product.sku}</Typography>
                        </TableCell>
                        <TableCell>{product.quantity}</TableCell>
                        <TableCell>{formatPrice(product.costCents)}</TableCell>
                        <TableCell>{formatPrice(product.listPriceCents)}</TableCell>
                        <TableCell>{formatPrice(product.ceilingPriceCents)}</TableCell>
                        <TableCell>{formatPrice(product.sellPriceCents)}</TableCell>
                      </TableRow>
                    ))}
                    {!snapshot.products.length && <TableRow><TableCell colSpan={6}>This revision has no eligible products.</TableCell></TableRow>}
                  </TableBody>
                </Table>
              </TableContainer>
              {snapshot.exceptions.length > 0 && (
                <Typography variant="body2" color="text.secondary">
                  Flagged items · {snapshot.exceptions.map(item => `${item.sku} (qty ${item.quantity}, ${item.reason === "zero-quantity" ? "zero quantity" : "off-contract"}, ${item.excluded ? "excluded" : "pending review"})`).join(", ")}
                </Typography>
              )}
            </>
          )}
          {sales && items && (
            <>
              <Typography component="h2" variant="subtitle1" sx={{ fontWeight: 750 }}>Quote activity</Typography>
              {activity.length ? <QuoteActivityTable items={activity} /> :
                <Typography variant="body2" color="text.secondary">No activity was recorded for this quote.</Typography>}
            </>
          )}
        </Stack>
      </DialogContent>
      <DialogActions><Button onClick={onClose}>Close</Button></DialogActions>
    </Dialog>
  );
}

function RevisionManagers({ snapshot }: { snapshot: QuoteRevision }) {
  return (
    <Paper component="section" variant="outlined" aria-labelledby="revision-managers-title"
      sx={{ p: 2, bgcolor: "#edf5f0", borderColor: "#c6ded1" }}>
      <Stack spacing={1.25}>
        <Typography component="h2" variant="subtitle1" id="revision-managers-title" sx={{ fontWeight: 750 }}>
          Managers through Rev. {snapshot.revision}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Saved by <strong>{snapshot.savedBy?.name ?? "Unknown editor"}</strong> · {snapshot.savedAt} UTC
        </Typography>
        <Stack direction="row" sx={{ gap: 0.75, flexWrap: "wrap" }}>
          {snapshot.workedManagers.length ? snapshot.workedManagers.map(manager => {
            const savedThisRevision = manager.id === snapshot.savedBy?.id;
            return (
              <Chip key={manager.id} size="small"
                color={savedThisRevision ? "primary" : "default"} variant={savedThisRevision ? "filled" : "outlined"}
                label={savedThisRevision ? `${manager.name} · Saved this revision` : manager.name} />
            );
          }) : <Typography variant="body2" color="text.secondary">No manager contributions recorded for this revision.</Typography>}
        </Stack>
      </Stack>
    </Paper>
  );
}

function QuoteActivityTable({ items }: { items: QuoteActivity[] }) {
  return (
    <TableContainer component={Paper} variant="outlined">
      <Table size="small" aria-label="Quote activity" sx={{ minWidth: 580 }}>
        <TableHead><TableRow>{["Changed (UTC)", "By", "Field", "Previous", "New"].map(label => <TableCell key={label}>{label}</TableCell>)}</TableRow></TableHead>
        <TableBody>
          {items.map((item, index) => {
            const label = item.kind === "status" ? "Status" : item.kind === "cost" ? "Unit cost" : "Unit sell price";
            const display = (value: string | null) => item.kind === "status" ? (value ?? "—") : formatPrice(value === null ? null : Number(value));
            return (
              <TableRow key={index}>
                <TableCell>{item.changedAt}</TableCell>
                <TableCell>{item.actorName}</TableCell>
                <TableCell>{label}{item.sku && <> · {item.sku}</>}</TableCell>
                <TableCell>{display(item.previousValue)}</TableCell>
                <TableCell>{display(item.nextValue)}</TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
