import DeleteOutlined from "@mui/icons-material/DeleteOutlined";
import EditOutlined from "@mui/icons-material/EditOutlined";
import InfoOutlined from "@mui/icons-material/InfoOutlined";
import { useState } from "react";
import { Button, Chip, IconButton, Stack, TableCell, TableRow, TextField, Tooltip, Typography } from "@mui/material";
import { PriceApiError, savePrice } from "./price-api";
import type { PriceRow } from "./price-api";
import { formatPrice, priceInputValue, readPrices } from "./price-format";

interface PriceGridRowProps {
  row: PriceRow;
  token: string;
  onDetails: (row: PriceRow) => void;
  onDelete: (row: PriceRow) => void;
  onSaved: () => void;
  onSessionExpired: () => void;
}

export function PriceGridRow({ row, token, onDetails, onDelete, onSaved, onSessionExpired }: PriceGridRowProps) {
  const [draft, setDraft] = useState<{ list: string; ceiling: string }>();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function save() {
    if (!draft || saving) return;
    setSaving(true);
    setError("");
    try {
      const { contractId, productId } = row;
      await savePrice(token, { contractId, productId, ...readPrices(draft.ceiling, draft.list) }, false);
      setDraft(undefined);
      onSaved();
    } catch (cause) {
      if (cause instanceof PriceApiError && cause.status === 401) onSessionExpired();
      else setError(cause instanceof Error ? cause.message : "Could not save price.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <TableRow hover selected={Boolean(draft)}>
      <TableCell component="th" scope="row" sx={{ minWidth: 235 }}>
        <Typography variant="body2" sx={{ fontWeight: 700 }}>{row.description}</Typography>
        <Typography variant="caption" color="text.secondary">{row.sku}</Typography>
        {error && draft && <Typography role="alert" variant="caption" color="error" sx={{ display: "block" }}>{error}</Typography>}
      </TableCell>
      <TableCell><Chip size="small" label={row.contractCode} sx={{ bgcolor: "#e8f1ec", color: "#245946", fontWeight: 650 }} /></TableCell>
      <TableCell align="right">
        {draft ? <TextField size="small" value={draft.list} disabled={saving} sx={{ minWidth: 108 }}
          slotProps={{ htmlInput: { "aria-label": "List price in dollars", inputMode: "decimal" } }}
          onChange={event => setDraft({ ...draft, list: event.target.value })} /> : formatPrice(row.listPriceCents)}
      </TableCell>
      <TableCell align="right" sx={{ fontWeight: 700 }}>
        {draft ? <TextField size="small" value={draft.ceiling} disabled={saving} sx={{ minWidth: 108 }} autoFocus
          slotProps={{ htmlInput: { "aria-label": "Ceiling price in dollars", inputMode: "decimal" } }}
          onChange={event => setDraft({ ...draft, ceiling: event.target.value })}
          onKeyDown={event => { if (event.key === "Enter") void save(); }} /> : formatPrice(row.ceilingPriceCents)}
      </TableCell>
      <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
        {draft ? (
          <Stack direction="row" spacing={0.5} sx={{ justifyContent: "flex-end" }}>
            <Button size="small" onClick={() => setDraft(undefined)} disabled={saving}>Cancel</Button>
            <Button size="small" variant="contained" onClick={save} disabled={saving}>{saving ? "Saving…" : "Save"}</Button>
          </Stack>
        ) : (
          <>
            <Tooltip title="Product details"><IconButton size="small" aria-label={`Product details for ${row.sku}`} onClick={() => onDetails(row)}><InfoOutlined fontSize="small" /></IconButton></Tooltip>
            <Tooltip title="Edit prices"><IconButton size="small" aria-label={`Edit prices for ${row.sku}`} onClick={() => {
              setError("");
              setDraft({ list: priceInputValue(row.listPriceCents), ceiling: priceInputValue(row.ceilingPriceCents) });
            }}><EditOutlined fontSize="small" /></IconButton></Tooltip>
            <Tooltip title="Delete price"><IconButton size="small" aria-label={`Delete price for ${row.sku}`} onClick={() => onDelete(row)}><DeleteOutlined fontSize="small" /></IconButton></Tooltip>
          </>
        )}
      </TableCell>
    </TableRow>
  );
}
