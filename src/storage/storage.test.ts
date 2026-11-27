import { afterEach, describe, expect, it } from "vitest";
import { mergeData, loadData, saveData } from "./storage";
import type { AppData } from "../types";

const STORAGE_KEY = "confere-jogo-megasena-v1";
const store = new Map<string, string>();

function installStorage() {
  store.clear();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
    },
  });
}

afterEach(() => {
  store.clear();
  Reflect.deleteProperty(globalThis, "localStorage");
});

describe("persistência local", () => {
  it("salva e restaura dados do navegador", () => {
    installStorage();
    const data: AppData = {
      version: 1,
      contests: [{ id: "contest-1", number: "3088", date: "", result: null }],
      bets: [{ id: "bet-1", numbers: [1, 2, 3, 4, 5, 6], contestId: "contest-1", createdAt: "2026-11-26" }],
    };

    expect(saveData(data)).toBe(true);
    expect(store.has(STORAGE_KEY)).toBe(true);
    expect(loadData()).toEqual(data);
  });

  it("mescla registros por identificador sem criar cópias", () => {
    const local: AppData = {
      version: 1,
      contests: [{ id: "contest-1", number: "3088", date: "", result: null }],
      bets: [{ id: "bet-1", numbers: [1, 2, 3, 4, 5, 6], contestId: "contest-1", createdAt: "2026-11-26" }],
    };
    const imported: AppData = {
      version: 1,
      contests: [{ id: "contest-1", number: "3088", date: "2026-11-19", result: null }],
      bets: [
        { id: "bet-1", numbers: [6, 5, 4, 3, 2, 1], contestId: "contest-1", createdAt: "2026-11-26" },
        { id: "bet-2", numbers: [7, 8, 9, 10, 11, 12], contestId: "contest-1", createdAt: "2026-11-27" },
      ],
    };
    const merged = mergeData(local, imported);

    expect(merged.contests).toHaveLength(1);
    expect(merged.contests[0].date).toBe("2026-11-19");
    expect(merged.bets).toHaveLength(2);
  });
});
