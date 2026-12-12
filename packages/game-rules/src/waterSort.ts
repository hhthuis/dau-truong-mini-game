import type { Difficulty, WaterSortBoardView } from '@game/protocol';
import { mulberry32 } from './vendor/decanta/generator';
import { WATER_SORT_BANK } from './vendor/decanta/water-sort-bank';

/** All GAME Water Sort rounds use four liquid units per color and two spare bottles. */
export const WATER_SORT_SPECS: Record<Difficulty, { colors: number; capacity: 4; emptyTubes: 2 }> = {
  easy: { colors: 4, capacity: 4, emptyTubes: 2 },
  medium: { colors: 6, capacity: 4, emptyTubes: 2 },
  hard: { colors: 8, capacity: 4, emptyTubes: 2 },
};

const WATER_SORT_BANK_SIZE: Record<Difficulty, number> = { easy: 50, medium: 50, hard: 25 };

export function createWaterSortBoard(difficulty: Difficulty, levelRef: string, seed: number): WaterSortBoardView {
  const spec = WATER_SORT_SPECS[difficulty];
  void levelRef;
  const bank = WATER_SORT_BANK[difficulty];
  if (bank.length !== WATER_SORT_BANK_SIZE[difficulty]) throw new Error(`Water Sort bank ${difficulty} must contain exactly ${WATER_SORT_BANK_SIZE[difficulty]} puzzles`);
  const selection = mulberry32((seed ^ 0x5753505a) >>> 0)();
  const selected = bank[Math.floor(selection * bank.length)];
  const tubes = selected.tubes.map((tube) => [...tube]);
  if (tubes.length !== spec.colors + spec.emptyTubes || tubes.some((tube) => tube.length > spec.capacity)) {
    throw new Error(`Water Sort bank entry ${selected.ref} does not match ${difficulty} settings`);
  }
  return { kind: 'water-sort', capacity: spec.capacity, tubes, initialTubes: tubes.map((tube) => [...tube]), moveCount: 0 };
}
