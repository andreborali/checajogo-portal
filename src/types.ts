export interface Contest {
  id: string;
  number: string;
  date: string;
  result: number[] | null;
}

export interface Bet {
  id: string;
  numbers: number[];
  contestId: string | null;
  createdAt: string;
}

export interface AppData {
  version: 1;
  contests: Contest[];
  bets: Bet[];
}
