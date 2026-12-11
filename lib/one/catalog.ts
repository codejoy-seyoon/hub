export type Chapter = { id: string; name: string; region: string; area: string };
export type Area = { name: string; shapes: string[]; point: number[]; label: { side: string; y: number }; chapters: Chapter[] };
export type Region = { name: string; features: { name: string; path: string }[]; areas: Area[]; subdivisions: unknown };
export type Catalog = { version: number; updatedAt: string; checkedAt: string; sourceUrl: string; regions: Record<string, Region> };
export type Roster = { updated: string; roster: Record<string, string[]> };

export function parseRoster(source: string): Roster {
  if (source.length > 1_000_000) throw new Error('챕터 원본이 허용 크기를 초과했습니다.');
  // Parse the public assignment as JSON; never execute the remote JavaScript.
  const match = source.replace(/^\s*\/\/[^\n]*(?:\n|$)/gm, '').trim().match(/^window\.BNI_CHAPTERS\s*=\s*(\{[\s\S]*\})\s*;?\s*$/);
  if (!match) throw new Error('챕터 원본 형식이 바뀌었습니다.');
  return validateRoster(JSON.parse(match[1]));
}

export function validateRoster(value: unknown): Roster {
  const candidate = value as Roster | null;
  if (!candidate || typeof candidate.updated !== 'string' || !Number.isFinite(Date.parse(candidate.updated)) ||
    !candidate.roster || typeof candidate.roster !== 'object' || Array.isArray(candidate.roster)) throw new Error('잘못된 챕터 자료입니다.');
  const entries = Object.entries(candidate.roster);
  if (!entries.length || entries.length > 200 || !entries.every(([area, names]) =>
    area.length > 0 && area.length < 100 && Array.isArray(names) && names.length <= 1000 &&
    names.every(name => typeof name === 'string' && name.trim().length > 0 && name.length < 100) && new Set(names).size === names.length
  ) || !entries.some(([, names]) => names.length > 0)) throw new Error('비어 있거나 잘못된 챕터 목록입니다.');
  return { updated: candidate.updated, roster: candidate.roster };
}

export function mergeRoster(catalog: Catalog, input: unknown, checkedAt: string): Catalog {
  const next = validateRoster(input);
  if (!Number.isFinite(Date.parse(checkedAt))) throw new Error('확인 시각이 없습니다.');
  if (Date.parse(next.updated) < Date.parse(catalog.updatedAt)) throw new Error('이전 버전의 목록입니다.');
  const known = new Set(Object.values(catalog.regions).flatMap(region => region.areas.map(area => area.name)));
  const unknown = Object.keys(next.roster).filter(name => !known.has(name));
  // New regions need an explicit geographic mapping; keep last good data instead of hiding them.
  if (unknown.length) throw new Error('새 권역의 지도 연결이 필요합니다.');
  const regions = Object.fromEntries(Object.entries(catalog.regions).map(([name, region]) => [name, {
    ...region,
    areas: region.areas.map(area => ({ ...area, chapters: (next.roster[area.name] || []).map(chapter => ({
      id: `${name}|${area.name}|${chapter}`, name: chapter, region: name, area: area.name,
    })) })),
  }]));
  return { ...catalog, regions, updatedAt: next.updated, checkedAt };
}

export const chaptersIn = (region?: Region) => region?.areas.flatMap(area => area.chapters) || [];
