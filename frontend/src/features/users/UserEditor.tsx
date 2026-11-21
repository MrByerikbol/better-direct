import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Alert, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, LinearProgress, MenuItem, Stack, TextField } from "@mui/material";
import { loadOrganizationOptions } from "../organization/organization-options";
import type { Organization } from "../organization/organization-api";
import { listContracts } from "./contract-api";
import type { ContractOption } from "./contract-api";
import { listRoles } from "./role-api";
import { saveUser, UserApiError } from "./user-api";
import type { User } from "./user-api";

interface UserEditorProps {
  token: string;
  user?: User;
  onClose: () => void;
  onSaved: () => void;
  onSessionExpired: () => void;
}

function rolesForOrganization(roles: string[], organization?: Organization): string[] {
  if (organization?.type === "buyer") return roles.filter(role => role === "government");
  if (organization?.type === "seller") return roles.filter(role => role === "sales-rep" || role === "sales-manager" || role === "program-manager");
  return roles.filter(role => role === "superadmin");
}

function needsContractAssignments(roles: readonly string[]): boolean {
  return roles.includes("program-manager");
}

export function UserEditor({ token, user, onClose, onSaved, onSessionExpired }: UserEditorProps) {
  const [organizationId, setOrganizationId] = useState(user?.organizationId ?? "");
  const [roles, setRoles] = useState(user?.roles ? user.roles.split(", ") : []);
  const [contractIds, setContractIds] = useState(() =>
    needsContractAssignments(user?.roles.split(", ") ?? []) ? user?.contractIds ?? [] : [],
  );
  const [reference, setReference] = useState<{ organizations: Organization[]; roles: string[] }>();
  const [contracts, setContracts] = useState<ContractOption[]>();
  const [contractError, setContractError] = useState(false);
  const [referenceError, setReferenceError] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const needsContracts = needsContractAssignments(roles);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      loadOrganizationOptions(token, controller.signal),
      listRoles(token, controller.signal),
    ])
      .then(([organizations, roles]) => {
        if (!controller.signal.aborted) setReference({ organizations, roles });
      })
      .catch(() => {
        if (!controller.signal.aborted) setReferenceError("Could not load organization and role options. Close the dialog and try again.");
      });
    return () => controller.abort();
  }, [token]);

  useEffect(() => {
    if (!needsContracts) return;
    const controller = new AbortController();
    setContractError(false);
    listContracts(token, controller.signal)
      .then(items => { if (!controller.signal.aborted) setContracts(items); })
      .catch(() => { if (!controller.signal.aborted) setContractError(true); });
    return () => controller.abort();
  }, [token, needsContracts]);

  const availableRoles = rolesForOrganization(
    reference?.roles ?? [],
    reference?.organizations.find(organization => organization.id === organizationId),
  );

  function changeOrganization(id: string) {
    const organization = reference?.organizations.find(option => option.id === id);
    setOrganizationId(id);
    setRoles(current => rolesForOrganization(current, organization));
    setContractIds([]);
    setError("");
  }

  const canSave = Boolean(reference && roles.length && (!needsContracts || (contracts && !contractError && contractIds.length)) && !saving);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSave) return;
    const fields = new FormData(event.currentTarget);
    const password = String(fields.get("password") ?? "");
    setSaving(true);
    setError("");
    try {
      await saveUser(token, {
        name: String(fields.get("name")),
        email: String(fields.get("email")),
        active: fields.has("active"),
        organizationId: organizationId || null,
        roles,
        contractIds: needsContracts ? contractIds : [],
        ...(password && { password }),
      }, user?.id);
      onSaved();
    } catch (cause) {
      if (cause instanceof UserApiError && cause.status === 401) onSessionExpired();
      else setError(cause instanceof UserApiError ? cause.message : "Could not save the user. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open onClose={saving ? undefined : onClose} fullWidth maxWidth="sm" aria-labelledby="user-editor-title">
      <DialogTitle id="user-editor-title">{user ? "Edit user" : "Create user"}</DialogTitle>
      <form onSubmit={submit}>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {error && <Alert severity="error">{error}</Alert>}
            {referenceError && <Alert severity="error">{referenceError}</Alert>}
            {needsContracts && contractError && <Alert severity="error">Could not load contracts. Close the dialog and try again.</Alert>}
            {!reference && !referenceError && <LinearProgress aria-label="Loading user options" />}
            <TextField label="Name" name="name" defaultValue={user?.name} required />
            <TextField label="Email" name="email" type="email" defaultValue={user?.email} required />
            <TextField label={user ? "New password" : "Password"} name="password" type="password" autoComplete="new-password"
              required={!user} helperText={user ? "Leave blank to keep the current password." : undefined} />
            <TextField select label="Organization" value={reference ? organizationId : ""} disabled={!reference || saving}
              onChange={event => changeOrganization(event.target.value)}>
              <MenuItem value="">No organization</MenuItem>
              {reference?.organizations.map(org => <MenuItem value={org.id} key={org.id}>{org.name} ({org.type})</MenuItem>)}
            </TextField>
            <TextField select label="Roles" value={reference ? roles : []} disabled={!reference || saving}
              helperText="Government requires a buyer organization. Seller roles require a seller organization."
              slotProps={{ select: { multiple: true, onChange: event => {
                const value = event.target.value;
                const selected = typeof value === "string" ? value.split(",") : value as string[];
                setRoles(selected);
                if (!needsContractAssignments(selected)) setContractIds([]);
                setError("");
              } } }}>
              {availableRoles.map(role => <MenuItem value={role} key={role}>{role}</MenuItem>)}
            </TextField>
            {needsContracts && (
              <TextField select label="Assigned contracts" value={contracts ? contractIds : []} disabled={!contracts || saving}
                helperText={!contracts && !contractError ? "Loading contracts…" : "Select the contracts assigned to the program manager."}
                slotProps={{ select: { multiple: true, onChange: event => {
                  const value = event.target.value;
                  setContractIds(typeof value === "string" ? value.split(",") : value as string[]);
                } } }}>
                {contracts?.map(contract => (
                  <MenuItem key={contract.id} value={contract.id}>{contract.code} · {contract.name}</MenuItem>
                ))}
              </TextField>
            )}
            <FormControlLabel control={<Checkbox name="active" defaultChecked={user?.active ?? true} />} label="Active account" />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={saving}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={!canSave}>
            {saving ? "Saving…" : user ? "Save changes" : "Create user"}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
