import Search from "@mui/icons-material/Search";
import { Checkbox, Chip, InputAdornment, Paper, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography } from "@mui/material";
import { useState } from "react";
import type { RfqProductOption } from "./rfq-api";

interface RfqProductPickerProps {
  products: RfqProductOption[];
  selection: ReadonlyMap<string, string>;
  onChange: (id: string, quantity?: string) => void;
  disabled: boolean;
}

export function RfqProductPicker({ products, selection, onChange, disabled }: RfqProductPickerProps) {
  const [search, setSearch] = useState("");
  const [selectedOnly, setSelectedOnly] = useState(false);
  const term = search.trim().toLowerCase();
  const matches = products.filter(product =>
    (!selectedOnly || selection.has(product.id)) &&
    [product.description, product.sku, product.manufacturer, product.category].some(value => value.toLowerCase().includes(term)),
  );

  return (
    <Stack spacing={1.5}>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ alignItems: { sm: "center" } }}>
        <TextField size="small" label="Find products" value={search} onChange={event => setSearch(event.target.value)}
          sx={{ flex: 1 }} slotProps={{ input: { startAdornment: <InputAdornment position="start"><Search fontSize="small" /></InputAdornment> } }} />
        <Chip label={`${selection.size} selected`} clickable aria-pressed={selectedOnly}
          color={selectedOnly ? "primary" : "default"} variant={selectedOnly ? "filled" : "outlined"}
          onClick={() => setSelectedOnly(current => !current)} />
      </Stack>
      <TableContainer component={Paper} variant="outlined" sx={{ maxHeight: 310 }}>
        <Table stickyHeader size="small" aria-label="Eligible products" sx={{ minWidth: 395 }}>
          <TableHead>
            <TableRow>
              <TableCell padding="checkbox" aria-label="Select product" />
              <TableCell>Product</TableCell>
              <TableCell sx={{ width: 110 }}>Quantity</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {matches.map(product => {
              const selected = selection.has(product.id);
              return (
                <TableRow key={product.id} selected={selected} hover>
                  <TableCell padding="checkbox">
                    <Checkbox checked={selected} disabled={disabled || (!selected && selection.size >= 100)}
                      onChange={(_, checked) => onChange(product.id, checked ? "1" : undefined)}
                      slotProps={{ input: { "aria-label": `Select ${product.sku}` } }} />
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2" sx={{ fontWeight: 650 }}>{product.description}</Typography>
                    <Typography variant="caption" color="text.secondary">{product.sku} · {product.manufacturer}</Typography>
                  </TableCell>
                  <TableCell>
                    {selected && (
                      <TextField size="small" value={selection.get(product.id)} disabled={disabled}
                        onChange={event => onChange(product.id, event.target.value)}
                        error={!isValidQuantity(selection.get(product.id) ?? "")}
                        slotProps={{ htmlInput: { inputMode: "numeric", "aria-label": `Quantity for ${product.sku}` } }} />
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
            {!matches.length && <TableRow><TableCell colSpan={3} align="center" sx={{ py: 4, color: "text.secondary" }}>
              {products.length ? "No products match this view." : "This contract has no available products."}
            </TableCell></TableRow>}
          </TableBody>
        </Table>
      </TableContainer>
    </Stack>
  );
}

export function isValidQuantity(value: string): boolean {
  return /^\d+$/.test(value) && Number.isSafeInteger(Number(value)) && Number(value) > 0;
}
