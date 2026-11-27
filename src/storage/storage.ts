import { EMPTY_DATA, parseBackup } from "../domain/lottery";
import type { AppData } from "../types";

const STORAGE_KEY = "confere-jogo-megasena-v1";

export function loadData(): AppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? parseBackup(JSON.parse(raw)) : EMPTY_DATA;
  } catch {
    return EMPTY_DATA;
  }
}

export function saveData(data: AppData): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function mergeData(localData: AppData, importedData: AppData): AppData {
  const contests = new Map(localData.contests.map((contest) => [contest.id, contest]));
  importedData.contests.forEach((contest) => contests.set(contest.id, contest));

  const bets = new Map(localData.bets.map((bet) => [bet.id, bet]));
  importedData.bets.forEach((bet) => bets.set(bet.id, bet));

  return {
    version: 1,
    contests: [...contests.values()],
    bets: [...bets.values()],
  };
}

export function downloadBackup(data: AppData): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `checa-jogo-backup-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  URL.revokeObjectURL(url);
}
