import type { AppData, Bet, Contest } from "../types";

export const EMPTY_DATA: AppData = {
  version: 1,
  contests: [],
  bets: [],
};

export interface ParsedLine {
  line: number;
  numbers: number[];
}

export interface ParseIssue {
  line: number;
  message: string;
  value: string;
}

export interface ParseResult {
  entries: ParsedLine[];
  issues: ParseIssue[];
}

function validateNumberSet(numbers: number[], duplicateMessage: string): string | null {
  if (numbers.some((number) => !Number.isInteger(number) || number < 1 || number > 60)) {
    return "Cada dezena deve ser um número inteiro entre 01 e 60.";
  }
  if (new Set(numbers).size !== numbers.length) return duplicateMessage;
  return null;
}

export function validateNumbers(numbers: number[]): string | null {
  if (numbers.length < 6 || numbers.length > 20) {
    return "Informe uma aposta com seis a vinte dezenas.";
  }
  return validateNumberSet(numbers, "As dezenas da aposta precisam ser diferentes.");
}

export function validateDrawNumbers(numbers: number[]): string | null {
  if (numbers.length !== 6) return "Informe exatamente seis dezenas sorteadas.";
  return validateNumberSet(numbers, "As seis dezenas sorteadas precisam ser diferentes.");
}

function parseNumberTokens(value: string): number[] {
  const tokens = value.trim().split(/[\s,-]+/).filter(Boolean);
  if (tokens.some((token) => !/^\d{1,2}$/.test(token))) {
    throw new Error("Use apenas dezenas numéricas separadas por espaços, hífens ou vírgulas.");
  }
  return tokens.map(Number);
}

function parseNumbers(value: string, validate: (numbers: number[]) => string | null): number[] {
  const numbers = parseNumberTokens(value);
  const validationError = validate(numbers);
  if (validationError) throw new Error(validationError);
  return numbers.sort((a, b) => a - b);
}

export function parseNumberLine(value: string): number[] {
  return parseNumbers(value, validateNumbers);
}

export function parseDrawResultLine(value: string): number[] {
  return parseNumbers(value, validateDrawNumbers);
}

export function parseBetText(value: string): ParseResult {
  const entries: ParsedLine[] = [];
  const issues: ParseIssue[] = [];

  value.split(/\r?\n/).forEach((rawLine, index) => {
    const line = rawLine.trim();
    if (!line) return;
    try {
      entries.push({ line: index + 1, numbers: parseNumberLine(line) });
    } catch (error) {
      issues.push({
        line: index + 1,
        message: error instanceof Error ? error.message : "Linha inválida.",
        value: rawLine,
      });
    }
  });

  return { entries, issues };
}

export function countHits(bet: number[], result: number[]): number {
  const drawn = new Set(result);
  return bet.reduce((hits, number) => hits + Number(drawn.has(number)), 0);
}

export function sortBetsByHits(bets: Bet[], result: number[]): Bet[] {
  return [...bets].sort((a, b) => {
    const difference = countHits(b.numbers, result) - countHits(a.numbers, result);
    if (difference !== 0) return difference;
    return a.createdAt.localeCompare(b.createdAt);
  });
}

export function makeId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isValidContest(value: unknown): value is Contest {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === "string" &&
    typeof value.number === "string" &&
    typeof value.date === "string" &&
    (value.result === null ||
      (Array.isArray(value.result) &&
        validateDrawNumbers(value.result as number[]) === null))
  );
}

function isValidBet(value: unknown, contestIds: Set<string>): value is Bet {
  if (!isRecord(value) || !Array.isArray(value.numbers)) return false;
  return (
    typeof value.id === "string" &&
    validateNumbers(value.numbers as number[]) === null &&
    (value.contestId === null ||
      (typeof value.contestId === "string" && contestIds.has(value.contestId))) &&
    typeof value.createdAt === "string"
  );
}

export function parseBackup(value: unknown): AppData {
  if (
    !isRecord(value) ||
    value.version !== 1 ||
    !Array.isArray(value.contests) ||
    !Array.isArray(value.bets)
  ) {
    throw new Error("Este arquivo não parece ser um backup válido do Checa Jogo.");
  }

  const contests = value.contests;
  if (!contests.every(isValidContest)) {
    throw new Error("O backup contém um concurso ou resultado inválido.");
  }
  const contestIds = new Set(contests.map((contest) => contest.id));
  if (contestIds.size !== contests.length) {
    throw new Error("O backup contém identificadores de concurso repetidos.");
  }

  const bets = value.bets;
  if (!bets.every((bet) => isValidBet(bet, contestIds))) {
    throw new Error("O backup contém uma aposta inválida ou associada a concurso ausente.");
  }
  if (new Set(bets.map((bet) => bet.id)).size !== bets.length) {
    throw new Error("O backup contém identificadores de aposta repetidos.");
  }

  return { version: 1, contests, bets };
}
