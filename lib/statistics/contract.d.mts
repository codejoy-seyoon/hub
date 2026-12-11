export interface StatisticsSnapshot {
  schemaVersion: 1;
  source: 'bni-connect';
  runId: string;
  collectedAt: string;
  period: { membershipAsOf: string; businessFrom: string; businessThrough: string };
  values: { chapters: number; members: number; averageChapterSize: number; businessEok: number };
  verification: { passed: true; method: 'crosscheck' | 'recount' };
  preview: boolean;
}
export const STALE_AFTER_MS: number;
export function validateSnapshot(input: unknown, now?: number, allowPreview?: boolean): StatisticsSnapshot;
export function businessDisplay(eok: number): {value: number; decimals: number; unit: string};
export function snapshotStatus(snapshot: StatisticsSnapshot, unavailable?: boolean, now?: number): string;
