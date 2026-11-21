import { useCallback, useEffect, useState } from "react";
import { CssBaseline } from "@mui/material";
import { ThemeProvider } from "@mui/material/styles";
import { LoginPage } from "../features/login/LoginPage";
import type { Session } from "../features/login/login-api";
import { theme } from "./theme";
import { Workspace } from "./workspace/Workspace";
import { readSession, storeSession } from "./workspace/workspace-storage";

export function App() {
  const [session, setSession] = useState(readSession);
  const signOut = useCallback(() => {
    storeSession(null);
    setSession(null);
  }, []);

  useEffect(() => {
    if (!session) return;
    const timeout = window.setTimeout(signOut, Math.max(0, session.expiresAt - Date.now()));
    return () => window.clearTimeout(timeout);
  }, [session, signOut]);

  function signedIn(nextSession: Session) {
    storeSession(nextSession);
    setSession(nextSession);
  }

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      {session ? <Workspace session={session} onSignOut={signOut} /> : <LoginPage onSignIn={signedIn} />}
    </ThemeProvider>
  );
}
