import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import App from "./App";
import { AuthProvider } from "./context/AuthContext";
import { AppDataProvider } from "./data/AppData";
import { ToastProvider } from "./components/ui/Toast";
import "./index.css";
import { initTheme } from "./theme";

initTheme();

const queryClient = new QueryClient();
createRoot(document.getElementById("root")!).render(<StrictMode><QueryClientProvider client={queryClient}><BrowserRouter><AuthProvider><AppDataProvider><ToastProvider><App /></ToastProvider></AppDataProvider></AuthProvider></BrowserRouter></QueryClientProvider></StrictMode>);
