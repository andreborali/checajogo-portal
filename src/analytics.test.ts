import { afterEach, describe, expect, it } from "vitest";
import {
  initializeAnalytics,
  readAnalyticsConsent,
  saveAnalyticsConsent,
  trackAction,
} from "./analytics";

const store = new Map<string, string>();
let scriptsAppended = 0;

function installBrowserStorage() {
  store.clear();
  scriptsAppended = 0;
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
    },
  });
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: { dataLayer: [] },
  });
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: {
      getElementById: () => null,
      createElement: () => ({}),
      head: { appendChild: () => { scriptsAppended += 1; } },
    },
  });
}

afterEach(() => {
  store.clear();
  Reflect.deleteProperty(globalThis, "localStorage");
  Reflect.deleteProperty(globalThis, "window");
  Reflect.deleteProperty(globalThis, "document");
});

describe("consentimento e eventos de analytics", () => {
  it("não registra ações sem consentimento", () => {
    installBrowserStorage();

    trackAction("bet_created");

    expect((window.dataLayer ?? [])).toEqual([]);
  });

  it("não inicializa o Tag Manager sem consentimento", () => {
    installBrowserStorage();

    initializeAnalytics();

    expect(scriptsAppended).toBe(0);
    expect(window.dataLayer).toEqual([]);
    expect(window.gtag).toBeUndefined();
  });

  it("registra somente o nome da ação após consentimento", () => {
    installBrowserStorage();
    saveAnalyticsConsent("granted");

    trackAction("bet_created");

    expect(readAnalyticsConsent()).toBe("granted");
    expect(window.dataLayer).toEqual([
      { event: "checa_jogo_action", action: "bet_created" },
    ]);
  });
});
