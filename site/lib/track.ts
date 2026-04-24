/**
 * Tiny tracking helper — safe on SSR, no-op when gtag isn't loaded.
 */

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    dataLayer?: Array<Record<string, unknown>>;
  }
}

export function track(event: string, params?: Record<string, unknown>) {
  if (typeof window === "undefined") return;
  if (typeof window.gtag === "function") {
    window.gtag("event", event, params || {});
  }
  if (Array.isArray(window.dataLayer)) {
    window.dataLayer.push({ event, ...(params || {}) });
  }
}
