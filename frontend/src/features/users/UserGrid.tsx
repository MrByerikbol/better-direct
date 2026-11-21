import DeleteOutlined from "@mui/icons-material/DeleteOutlined";
import EditOutlined from "@mui/icons-material/EditOutlined";
import { Avatar, Box, Chip, IconButton, LinearProgress, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow } from "@mui/material";
import type { User } from "./user-api";

interface UserGridProps {
  items: User[];
  loading: boolean;
  onEdit: (user: User) => void;
  onDelete: (user: User) => void;
}

export function UserGrid({ items, loading, onEdit, onDelete }: UserGridProps) {
  return (
    <TableContainer aria-busy={loading}>
      <Box sx={{ height: 4 }}>{loading && <LinearProgress aria-label="Loading users" />}</Box>
      <Table aria-label="Users" sx={{ minWidth: 660 }}>
        <TableHead sx={{ bgcolor: "#edf4ef" }}>
          <TableRow>
            {["Name", "Email", "Company", "Roles", "Status"].map(column => (
              <TableCell key={column} sx={{ fontWeight: 750 }}>{column}</TableCell>
            ))}
            <TableCell align="right" sx={{ fontWeight: 750 }}>Actions</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {items.map(user => (
            <TableRow key={user.id} hover>
              <TableCell component="th" scope="row" sx={{ fontWeight: 650 }}>
                <Stack direction="row" spacing={1.25} sx={{ alignItems: "center" }}>
                  <Avatar aria-hidden="true" sx={{ width: 34, height: 34, bgcolor: "#e8f1ec", color: "#245946", fontSize: "0.9rem" }}>
                    {user.name.trim().charAt(0).toUpperCase()}
                  </Avatar>
                  {user.name}
                </Stack>
              </TableCell>
              <TableCell>{user.email}</TableCell>
              <TableCell>{user.company ?? "—"}</TableCell>
              <TableCell>{user.roles || "—"}</TableCell>
              <TableCell>
                <Chip size="small" label={user.active ? "Active" : "Inactive"} variant="outlined"
                  sx={{ fontWeight: 650, color: user.active ? "#144a38" : "text.secondary", bgcolor: user.active ? "#edf7f0" : "#f3f4f4" }} />
              </TableCell>
              <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                <IconButton size="small" aria-label={`Edit ${user.name}`} onClick={() => onEdit(user)}><EditOutlined fontSize="small" /></IconButton>
                <IconButton size="small" aria-label={`Delete ${user.name}`} onClick={() => onDelete(user)}><DeleteOutlined fontSize="small" /></IconButton>
              </TableCell>
            </TableRow>
          ))}
          {!items.length && (
            <TableRow><TableCell colSpan={6} align="center" sx={{ py: 5, color: "text.secondary" }}>
              {loading ? "Loading users…" : "No users found."}
            </TableCell></TableRow>
          )}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
