import Search from "@mui/icons-material/Search";
import { useState } from "react";
import { Button, InputAdornment, MenuItem, Stack, TextField } from "@mui/material";
import type { PriceOptions } from "./price-api";

interface PriceFiltersProps {
  contracts: PriceOptions["contracts"];
  contractId: string;
  onSearch: (search: string) => void;
  onContract: (id: string) => void;
}

export function PriceFilters({ contracts, contractId, onSearch, onContract }: PriceFiltersProps) {
  const [search, setSearch] = useState("");
  return (
    <Stack component="form" direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ p: 2.5 }}
      onSubmit={event => { event.preventDefault(); onSearch(search.trim()); }}>
      <TextField size="small" label="Search by SKU or product" value={search} onChange={event => setSearch(event.target.value)}
        sx={{ flex: 1 }} slotProps={{ input: { startAdornment: <InputAdornment position="start"><Search fontSize="small" /></InputAdornment> } }} />
      <TextField select label="Contract" size="small" value={contractId} onChange={event => onContract(event.target.value)} sx={{ minWidth: 170 }}>
        <MenuItem value="">All contracts</MenuItem>
        {contracts.map(contract => <MenuItem key={contract.id} value={contract.id}>{contract.code}</MenuItem>)}
      </TextField>
      <Button type="submit" variant="outlined">Search</Button>
    </Stack>
  );
}
