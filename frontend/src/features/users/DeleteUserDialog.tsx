import { useState } from "react";
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle } from "@mui/material";
import { deleteUser, UserApiError } from "./user-api";
import type { User } from "./user-api";

interface DeleteUserDialogProps {
  token: string;
  user: User;
  onClose: () => void;
  onDeleted: () => void;
  onSessionExpired: () => void;
}

export function DeleteUserDialog({ token, user, onClose, onDeleted, onSessionExpired }: DeleteUserDialogProps) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  async function confirm() {
    if (deleting) return;
    setDeleting(true);
    setError("");
    try {
      await deleteUser(token, user.id);
      onDeleted();
    } catch (cause) {
      if (cause instanceof UserApiError && cause.status === 401) onSessionExpired();
      else setError(cause instanceof UserApiError ? cause.message : "Could not delete the user. Please try again.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Dialog open onClose={deleting ? undefined : onClose} aria-labelledby="delete-user-title">
      <DialogTitle id="delete-user-title">Delete user</DialogTitle>
      <DialogContent>
        <DialogContentText>Remove {user.name} ({user.email}) from the workspace?</DialogContentText>
        {error && <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert>}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={deleting}>Cancel</Button>
        <Button color="error" variant="contained" onClick={confirm} disabled={deleting}>
          {deleting ? "Deleting…" : "Delete user"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
