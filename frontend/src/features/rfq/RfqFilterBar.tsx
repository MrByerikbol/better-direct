import Search from "@mui/icons-material/Search";
import { Button, InputAdornment, MenuItem, Stack, TextField } from "@mui/material";
import { useState } from "react";
import { rfqStatuses } from "./rfq-api";
import type { Rfq, RfqFilters } from "./rfq-api";

export function RfqFilterBar({ contracts, onApply, showAssignment = false }: {
  contracts: Rfq["contract"][];
  onApply: (filters: RfqFilters) => void;
  showAssignment?: boolean;
}) {
  const [status, setStatus] = useState("");
  const [contractId, setContractId] = useState("");
  const [assignment, setAssignment] = useState<RfqFilters["assignment"]>("");
  return (
    <Stack component="form" direction={showAssignment ? { xs: "column", lg: "row" } : { xs: "column", md: "row" }} spacing={1.5} sx={{ p: 2.5 }}
      onSubmit={event => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        onApply({ search: String(form.get("search")).trim(), contractId, status, ...(showAssignment && { assignment }) });
      }}>
      <TextField size="small" label="Search RFQs or products" name="search" sx={{ flex: 1 }}
        slotProps={{ input: { startAdornment: <InputAdornment position="start"><Search fontSize="small" /></InputAdornment> } }} />
      <TextField select size="small" label="Contract" value={contractId} onChange={event => setContractId(event.target.value)} sx={{ minWidth: 175 }}>
        <MenuItem value="">All contracts</MenuItem>
        {contracts.map(contract => <MenuItem key={contract.id} value={contract.id}>{contract.code}</MenuItem>)}
      </TextField>
      <TextField select size="small" label="Status" value={status} onChange={event => setStatus(event.target.value)} sx={{ minWidth: 140 }}>
        <MenuItem value="">All statuses</MenuItem>
        {rfqStatuses.map(value => <MenuItem key={value} value={value}>{value}</MenuItem>)}
      </TextField>
      {showAssignment && (
        <TextField select size="small" label="Assignment" value={assignment}
          onChange={event => setAssignment(event.target.value as RfqFilters["assignment"])} sx={{ minWidth: 150 }}>
          <MenuItem value="">All assignments</MenuItem>
          <MenuItem value="assigned">Assigned</MenuItem>
          <MenuItem value="unassigned">Unassigned</MenuItem>
        </TextField>
      )}
      <Button type="submit" variant="contained">Search</Button>
    </Stack>
  );
}
