import { useState } from "react";
import Search from "@mui/icons-material/Search";
import { Button, InputAdornment, MenuItem, Stack, TextField } from "@mui/material";
import type { UserQuery } from "./user-api";

interface UserFiltersProps {
  role: UserQuery["role"];
  onSearch: (search: string) => void;
  onRoleChange: (role: UserQuery["role"]) => void;
}

export function UserFilters({ role, onSearch, onRoleChange }: UserFiltersProps) {
  const [search, setSearch] = useState("");

  return (
    <Stack component="form" direction={{ xs: "column", sm: "row" }} spacing={1.5}
      onSubmit={event => { event.preventDefault(); onSearch(search.trim()); }}
      sx={{ p: 2.5 }}>
      <TextField size="small" label="Search users" value={search} onChange={event => setSearch(event.target.value)}
        slotProps={{ input: { startAdornment: <InputAdornment position="start"><Search fontSize="small" /></InputAdornment> } }}
        sx={{ flex: 1 }} />
      <TextField select size="small" label="Role" value={role}
        onChange={event => onRoleChange(event.target.value as UserQuery["role"])} sx={{ minWidth: 178 }}>
        <MenuItem value="">All roles</MenuItem>
        <MenuItem value="superadmin">Superadmin</MenuItem>
        <MenuItem value="government">Government</MenuItem>
        <MenuItem value="sales-rep">Sales rep</MenuItem>
        <MenuItem value="sales-manager">Sales manager</MenuItem>
        <MenuItem value="program-manager">Program manager</MenuItem>
      </TextField>
      <Button type="submit" variant="contained">Search</Button>
    </Stack>
  );
}
