import { describe, expect, it } from "vitest";
import {
  countHits,
  parseBackup,
  parseBetText,
  parseDrawResultLine,
  parseNumberLine,
  sortBetsByHits,
  validateDrawNumbers,
  validateNumbers,
} from "./lottery";
import type { Bet } from "../types";

describe("validação e leitura de apostas", () => {
  it("aceita seis dezenas válidas e ordena a combinação", () => {
    expect(parseNumberLine("60 - 01 - 12 - 23 - 34 - 45")).toEqual([1, 12, 23, 34, 45, 60]);
    expect(validateNumbers([1, 12, 23, 34, 45, 60])).toBeNull();
  });

  it("aceita apostas de seis a vinte dezenas", () => {
    const twentyNumbers = Array.from({ length: 20 }, (_, index) => index + 1);

    expect(parseNumberLine(twentyNumbers.join(" "))).toEqual(twentyNumbers);
    expect(validateNumbers(twentyNumbers)).toBeNull();
    expect(() => parseNumberLine([...twentyNumbers, 21].join(" "))).toThrow(/seis a vinte/);
    expect(validateNumbers([...twentyNumbers, 21])).toMatch(/seis a vinte/);
  });

  it("mantém o resultado do sorteio limitado a seis dezenas", () => {
    expect(parseDrawResultLine("06 - 01 - 02 - 03 - 04 - 05")).toEqual([1, 2, 3, 4, 5, 6]);
    expect(() => parseDrawResultLine("01 - 02 - 03 - 04 - 05 - 06 - 07")).toThrow(/exatamente seis/);
    expect(validateDrawNumbers([1, 2, 3, 4, 5, 5])).toMatch(/diferentes/);
  });

  it("rejeita quantidade, faixa e dezenas repetidas", () => {
    expect(validateNumbers([1, 2, 3, 4, 5])).toMatch(/seis/);
    expect(validateNumbers([1, 2, 3, 4, 5, 61])).toMatch(/01 e 60/);
    expect(validateNumbers([1, 2, 3, 4, 5, 5])).toMatch(/diferentes/);
  });

  it("lê linhas válidas e reporta linhas inválidas sem descartar o restante", () => {
    const parsed = parseBetText("01, 02, 03, 04, 05, 06\n01 - 01 - 02 - 03 - 04 - 05\n");
    expect(parsed.entries).toHaveLength(1);
    expect(parsed.issues).toHaveLength(1);
    expect(parsed.issues[0].line).toBe(2);
  });

  it("aceita seis colunas de CSV em cada linha", () => {
    const parsed = parseBetText("01,02,03,04,05,06\n10,20,30,40,50,60");
    expect(parsed.entries.map((entry) => entry.numbers)).toEqual([
      [1, 2, 3, 4, 5, 6],
      [10, 20, 30, 40, 50, 60],
    ]);
  });

  it("importa uma aposta com vinte dezenas em uma linha", () => {
    const twentyNumbers = Array.from({ length: 20 }, (_, index) => index + 1);
    const parsed = parseBetText(twentyNumbers.join(","));

    expect(parsed.entries[0].numbers).toEqual(twentyNumbers);
    expect(parsed.issues).toHaveLength(0);
  });
});

describe("conferência e backup", () => {
  it("conta acertos e ordena da maior pontuação para a menor", () => {
    const bets: Bet[] = [
      { id: "a", numbers: [1, 2, 3, 4, 5, 6], contestId: null, createdAt: "2024-01-01" },
      { id: "b", numbers: [10, 11, 12, 13, 14, 15], contestId: null, createdAt: "2024-01-02" },
      { id: "c", numbers: [1, 2, 3, 4, 7, 8], contestId: null, createdAt: "2024-01-03" },
    ];
    const result = [1, 2, 3, 4, 5, 6];

    expect(countHits(bets[0].numbers, result)).toBe(6);
    expect(countHits(Array.from({ length: 20 }, (_, index) => index + 1), result)).toBe(6);
    expect(sortBetsByHits(bets, result).map((bet) => bet.id)).toEqual(["a", "c", "b"]);
  });

  it("classifica cada pontuação possível de zero a seis acertos", () => {
    const result = [1, 2, 3, 4, 5, 6];
    const hitCounts = Array.from({ length: 7 }, (_, hits) => {
      const bet = [...result.slice(0, hits), ...Array.from({ length: 6 - hits }, (_, index) => 7 + index)];
      return countHits(bet, result);
    });
    expect(hitCounts).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  it("valida o formato do backup e rejeita dados incompatíveis", () => {
    expect(parseBackup({ version: 1, contests: [], bets: [] })).toEqual({
      version: 1,
      contests: [],
      bets: [],
    });
    expect(() => parseBackup({ version: 2, contests: [], bets: [] })).toThrow(/backup válido/);
  });

  it("aceita apostas de vinte dezenas no backup e exige seis no resultado", () => {
    const twentyNumbers = Array.from({ length: 20 }, (_, index) => index + 1);
    const backup = {
      version: 1,
      contests: [{ id: "contest-1", number: "3088", date: "", result: [1, 2, 3, 4, 5, 6] }],
      bets: [{
        id: "bet-1",
        numbers: twentyNumbers,
        contestId: "contest-1",
        createdAt: "2026-11-26",
      }],
    };

    expect(parseBackup(backup).bets[0].numbers).toHaveLength(20);
    expect(() => parseBackup({
      ...backup,
      contests: [{ ...backup.contests[0], result: [1, 2, 3, 4, 5, 6, 7] }],
    })).toThrow(/resultado inválido/);
  });
});
