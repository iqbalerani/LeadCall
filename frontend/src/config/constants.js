const DEFAULT_API_BASE_URL = "http://localhost:8000";

function trimTrailingSlash(value) {
  return value.replace(/\/+$/, "");
}

function toWebSocketUrl(value) {
  return value.replace(/^http/i, "ws");
}

export const APP_NAME = import.meta.env.VITE_APP_NAME || "LeadCall";
export const API_BASE_URL = trimTrailingSlash(import.meta.env.VITE_API_BASE_URL || DEFAULT_API_BASE_URL);
export const WS_BASE_URL = trimTrailingSlash(
  import.meta.env.VITE_WS_BASE_URL || toWebSocketUrl(API_BASE_URL)
);
export const DEMO_API_KEY = import.meta.env.VITE_DEMO_API_KEY || "leadcall-demo-2026";
