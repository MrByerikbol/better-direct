import { useState } from "react";
import type { FormEvent } from "react";
import { Alert, Box, Button, InputAdornment, Stack, TextField, Typography } from "@mui/material";
import buyerSupplier from "./assets/buyer-supplier.png";
import { signIn } from "./login-api";
import type { Session } from "./login-api";

interface LoginPageProps {
  onSignIn: (session: Session) => void;
}

export function LoginPage({ onSignIn }: LoginPageProps) {
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const fields = new FormData(event.currentTarget);
    setError("");
    setSubmitting(true);
    try {
      const session = await signIn(String(fields.get("email")).trim(), String(fields.get("password")));
      onSignIn(session);
    } catch (cause) {
      setError(cause instanceof TypeError
        ? "Unable to reach the server. Please try again."
        : cause instanceof Error ? cause.message : "Unable to sign in.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Box sx={{
      minHeight: "100dvh",
      display: "grid",
      gridTemplateColumns: { md: "minmax(0, 1.15fr) minmax(0, 1fr)" },
      p: { xs: 0, md: 2 },
    }}>
      <Box
        component="aside"
        aria-label="About the procurement workspace"
        sx={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          overflow: "hidden",
          borderRadius: { md: 3 },
          p: { xs: 3, md: 4, lg: 6 },
          gap: { xs: 2, md: 3 },
          color: "#f3fbf5",
          bgcolor: "#0c2c24",
        }}
      >
        <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
          <Box aria-hidden="true" sx={{
            display: "grid",
            placeItems: "center",
            width: 40,
            height: 40,
            borderRadius: 1,
            bgcolor: "#d3f594",
            color: "#0c2c24",
            fontSize: 23,
            fontWeight: 750,
          }}>
            ⇄
          </Box>
          <Typography component="p" sx={{ fontWeight: 700 }}>Procurement Workspace</Typography>
        </Stack>

        <Box>
          <Typography component="h2" sx={{
            maxWidth: "15ch",
            fontSize: { xs: "1.65rem", md: "clamp(2.25rem, 4vw, 4.25rem)" },
            fontWeight: 740,
            letterSpacing: "-0.055em",
            lineHeight: 1.05,
          }}>
            Where government buyers and suppliers connect
          </Typography>
          <Typography sx={{ color: "#bcd4c7", maxWidth: "40ch", mt: 2, display: { xs: "none", md: "block" } }}>
            Buyers request products. Suppliers send quotes by contract. Buyers decide which quotes to accept.
          </Typography>
        </Box>

        <Box component="figure" sx={{ m: 0, display: { xs: "none", md: "block" } }}>
          <Box
            component="img"
            src={buyerSupplier}
            alt=""
            width={1536}
            height={1024}
            sx={{
              width: "100%",
              height: "auto",
              aspectRatio: "1.95",
              objectFit: "cover",
              display: "block",
              maskImage: "radial-gradient(ellipse 73% 63% at center, black 68%, transparent 100%)",
            }}
          />
          <Box component="figcaption" sx={{
            display: "grid",
            gridTemplateColumns: "repeat(3, 1fr)",
            gap: 1,
            textAlign: "center",
            color: "#bcd4c7",
            fontSize: "0.8rem",
            fontWeight: 650,
          }}>
            <Box component="span">Government buyer</Box>
            <Box component="span" sx={{ color: "#d3f594" }}>Contract quote</Box>
            <Box component="span">Supplier</Box>
          </Box>
        </Box>
      </Box>

      <Box
        component="main"
        sx={{
          display: "grid",
          placeItems: "center",
          position: "relative",
          isolation: "isolate",
          overflow: "hidden",
          borderRadius: { md: 3 },
          p: { xs: 3, sm: 6 },
          background: [
            "radial-gradient(ellipse at 108% 1%, #d7ebd4 0%, transparent 48%)",
            "radial-gradient(ellipse at 0% 100%, #e1edcf 0%, transparent 52%)",
            "linear-gradient(155deg, #fff 22%, #f5f8f2 75%)",
          ].join(", "),
          "&::before, &::after": {
            content: '""',
            position: "absolute",
            zIndex: -1,
            width: "150%",
            height: "38%",
            borderRadius: "50%",
            pointerEvents: "none",
          },
          "&::before": {
            right: "-68%",
            top: "-22%",
            transform: "rotate(23deg)",
            border: "1px solid #59846d33",
            boxShadow: "0 16px 0 #fff4, 0 17px 0 #59846d26, 0 34px 0 #fff3, 0 35px 0 #59846d1f",
          },
          "&::after": {
            left: "-59%",
            bottom: "-20%",
            transform: "rotate(-18deg)",
            background: "linear-gradient(135deg, #a9cd913d, #ebf3d247)",
            border: "1px solid #59846d26",
            boxShadow: "0 -13px 0 #fff5, 0 -14px 0 #59846d26, 0 -28px 0 #fff3, 0 -29px 0 #59846d1a",
          },
        }}
      >
        <Stack component="form" onSubmit={handleSubmit} spacing={2.5} sx={{ width: "100%", maxWidth: 420 }}>
          <Box sx={{ mb: 1 }}>
            <Typography component="h1" variant="h3" sx={{ fontWeight: 750, letterSpacing: "-0.045em", mb: 1 }}>Sign in</Typography>
            <Typography color="text.secondary">Use your organization email and password.</Typography>
          </Box>
          {error && <Alert severity="error">{error}</Alert>}
          <TextField label="Email address" name="email" type="email" autoComplete="username" required sx={{ "& .MuiInputBase-root": { bgcolor: "#ffffffb3" } }} />
          <TextField
            label="Password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            required
            sx={{ "& .MuiInputBase-root": { bgcolor: "#ffffffb3" } }}
            slotProps={{
              input: {
                endAdornment: (
                  <InputAdornment position="end">
                    <Button type="button" size="small" onClick={() => setShowPassword(!showPassword)}>
                      {showPassword ? "Hide" : "Show"}
                    </Button>
                  </InputAdornment>
                ),
              },
            }}
          />
          <Button variant="contained" size="large" type="submit" disabled={submitting} sx={{ minHeight: 52 }}>
            {submitting ? "Signing in…" : "Sign in"}
          </Button>
        </Stack>
      </Box>
    </Box>
  );
}
