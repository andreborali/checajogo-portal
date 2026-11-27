export type AnalyticsConsent = "granted" | "denied" | null;

export type AnalyticsAction =
  | "app_opened"
  | "bet_list_opened"
  | "bet_created"
  | "bet_updated"
  | "bet_edit_started"
  | "bet_deleted"
  | "bets_bulk_deleted"
  | "bets_all_deleted"
  | "bet_selection_changed"
  | "visible_bets_selection_toggled"
  | "import_panel_opened"
  | "bet_file_loaded"
  | "bets_imported"
  | "contest_manager_opened"
  | "contest_manager_closed"
  | "contest_created"
  | "contest_updated"
  | "contest_edit_started"
  | "contest_opened"
  | "contest_deleted"
  | "contest_filter_changed"
  | "draw_result_saved"
  | "draw_result_cleared"
  | "backup_file_loaded"
  | "backup_merged"
  | "backup_replaced"
  | "backup_exported"
  | "guided_tour_started"
  | "guided_tour_step_changed"
  | "guided_tour_closed"
  | "guided_tour_completed";

type DataLayerItem = Record<string, unknown> | unknown[];

declare global {
  interface Window {
    dataLayer?: DataLayerItem[];
    gtag?: (...args: unknown[]) => void;
  }
}

const GTM_ID = "GTM-WMQJ74DB";
const GTM_SCRIPT_ID = "checa-jogo-google-tag-manager";
const CONSENT_KEY = "checa-jogo-analytics-consent-v1";

function consentSettings(analyticsStorage: "granted" | "denied") {
  return {
    analytics_storage: analyticsStorage,
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
  };
}

export function readAnalyticsConsent(): AnalyticsConsent {
  try {
    const consent = localStorage.getItem(CONSENT_KEY);
    return consent === "granted" || consent === "denied" ? consent : null;
  } catch {
    return null;
  }
}

export function saveAnalyticsConsent(consent: Exclude<AnalyticsConsent, null>): void {
  try {
    localStorage.setItem(CONSENT_KEY, consent);
  } catch {
    // Keep the choice for this page session even if browser storage is unavailable.
  }

  if (consent === "denied" && typeof window !== "undefined") {
    window.gtag?.("consent", "update", consentSettings("denied"));
  }
}

export function initializeAnalytics(): void {
  if (
    typeof window === "undefined" ||
    typeof document === "undefined" ||
    readAnalyticsConsent() !== "granted"
  ) {
    return;
  }

  const dataLayer = window.dataLayer ?? [];
  window.dataLayer = dataLayer;
  window.gtag ??= (...args: unknown[]) => {
    window.dataLayer?.push(args);
  };

  const alreadyLoaded = Boolean(document.getElementById(GTM_SCRIPT_ID));
  if (!alreadyLoaded) {
    window.gtag("consent", "default", consentSettings("denied"));
    window.gtag("js", new Date());
  }
  window.gtag("consent", "update", consentSettings("granted"));
  if (alreadyLoaded) return;

  dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
  const script = document.createElement("script");
  script.id = GTM_SCRIPT_ID;
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtm.js?id=${GTM_ID}`;
  document.head.appendChild(script);
}

export function trackAction(action: AnalyticsAction): void {
  if (typeof window === "undefined" || readAnalyticsConsent() !== "granted") return;
  const dataLayer = window.dataLayer ?? [];
  window.dataLayer = dataLayer;
  dataLayer.push({ event: "checa_jogo_action", action });
}
