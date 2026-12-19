import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "next-themes";
import "./index.css";
import App from "./App.jsx";
import { queryClient } from "./lib/queryClient.js";
import { bootstrapSession } from "./store/bootstrapSession.js";

// Restore a cookie-based session before the first paint settles.
bootstrapSession();

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <ThemeProvider
        attribute="class"
        defaultTheme="system"
        enableSystem
        enableColorScheme
        disableTransitionOnChange
        storageKey="theme"
      >
        <App />
      </ThemeProvider>
    </QueryClientProvider>
  </StrictMode>
);
