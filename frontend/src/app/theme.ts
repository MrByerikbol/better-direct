import { createTheme } from "@mui/material/styles";

export const theme = createTheme({
  palette: {
    primary: { main: "#1e604c" },
    background: { default: "#f6f8f5", paper: "#fff" },
    text: { primary: "#152d26", secondary: "#486057" },
  },
  shape: { borderRadius: 12 },
  typography: {
    fontFamily: 'system-ui, -apple-system, "Segoe UI", sans-serif',
    button: { fontWeight: 700, textTransform: "none" },
  },
});
