import { useState } from "react";
import Search from "@mui/icons-material/Search";
import { Button, InputAdornment, MenuItem, Stack, TextField } from "@mui/material";
import type { OrganizationQuery } from "./organization-api";

interface OrganizationFiltersProps {
  type: OrganizationQuery["type"];
  onSearch: (search: string) => void;
  onTypeChange: (type: OrganizationQuery["type"]) => void;
}

export function OrganizationFilters({ type, onSearch, onTypeChange }: OrganizationFiltersProps) {
  const [search, setSearch] = useState("");

  return (
    <Stack component="form" direction={{ xs: "column", sm: "row" }} spacing={1.5}
      onSubmit={event => { event.preventDefault(); onSearch(search.trim()); }}
      sx={{ p: 2.5 }}>
      <TextField size="small" label="Search organizations" value={search} onChange={event => setSearch(event.target.value)}
        slotProps={{ input: { startAdornment: <InputAdornment position="start"><Search fontSize="small" /></InputAdornment> } }}
        sx={{ flex: 1 }} />
      <TextField select size="small" label="Organization type" value={type}
        onChange={event => onTypeChange(event.target.value as OrganizationQuery["type"])} sx={{ minWidth: 178 }}>
        <MenuItem value="">All types</MenuItem>
        <MenuItem value="buyer">Buyer</MenuItem>
        <MenuItem value="seller">Seller</MenuItem>
      </TextField>
      <Button type="submit" variant="contained">Search</Button>
    </Stack>
  );
}
