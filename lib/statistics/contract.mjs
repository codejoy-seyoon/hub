export const STALE_AFTER_MS = 36 * 60 * 60 * 1000;

function exact(object, keys) {
  if (!object || typeof object !== 'object' || Array.isArray(object) ||
      Object.keys(object).some(key => !keys.includes(key))) throw new Error('허용되지 않은 통계 항목입니다.');
}
function integer(value, min, max) {
  if (!Number.isSafeInteger(value) || value < min || value > max) throw new Error('통계 숫자 범위가 올바르지 않습니다.');
  return value;
}
export function validateSnapshot(input, now = Date.now(), allowPreview = false) {
  exact(input, ['schemaVersion','source','runId','collectedAt','period','values','verification','preview','publishedAt','stale']);
  if (input.schemaVersion !== 1 || input.source !== 'bni-connect' ||
      !/^[a-zA-Z0-9_-]{8,100}$/.test(input.runId || '')) throw new Error('통계 출처나 실행 번호가 올바르지 않습니다.');
  if (input.preview !== undefined && typeof input.preview !== 'boolean') throw new Error('미리보기 형식 오류');
  if (input.preview && !allowPreview) throw new Error('운영에는 미리보기 숫자를 게시할 수 없습니다.');
  if (typeof input.collectedAt !== 'string' || !/(Z|[+-]\d\d:\d\d)$/.test(input.collectedAt)) throw new Error('집계 시각에는 시간대가 필요합니다.');
  const time = Date.parse(input.collectedAt);
  if (!Number.isFinite(time) || time > now + 300000) throw new Error('집계 시각이 올바르지 않습니다.');
  const koreaDate = new Date(time + 9 * 3600000).toISOString().slice(0,10);
  exact(input.period, ['membershipAsOf','businessFrom','businessThrough']);
  if (input.period.membershipAsOf !== koreaDate || input.period.businessFrom !== '2018-01-01' ||
      input.period.businessThrough !== koreaDate.slice(0,7)) throw new Error('집계 기간이 일치하지 않습니다.');
  exact(input.values, ['chapters','members','averageChapterSize','businessEok']);
  const chapters = integer(input.values.chapters,1,100000);
  const members = integer(input.values.members,1,10000000);
  const averageChapterSize = Math.round(members / chapters * 10) / 10;
  if (input.values.averageChapterSize !== averageChapterSize) throw new Error('회원 수와 평균 챕터 크기가 일치하지 않습니다.');
  const businessEok = integer(input.values.businessEok,0,100000000);
  exact(input.verification, ['passed','method']);
  if (input.verification.passed !== true || !['crosscheck','recount'].includes(input.verification.method)) throw new Error('검증되지 않은 집계입니다.');
  return {
    schemaVersion:1, source:'bni-connect', runId:input.runId, collectedAt:input.collectedAt,
    period:{...input.period}, values:{chapters,members,averageChapterSize,businessEok},
    verification:{passed:true,method:input.verification.method}, preview:input.preview === true,
  };
}
export function businessDisplay(eok) {
  return eok >= 10000 ? {value:Number((eok / 10000).toFixed(2)),decimals:2,unit:'조 원'} : {value:eok,decimals:0,unit:'억 원'};
}
export function snapshotStatus(snapshot, unavailable = false, now = Date.now()) {
  const stamp = new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date(snapshot.collectedAt));
  const old = now - Date.parse(snapshot.collectedAt) > STALE_AFTER_MS;
  return `${snapshot.preview ? '미리보기 자료 · ' : ''}Connect 기준 · ${stamp} 집계${unavailable ? ' · 최신 확인 지연' : old ? ' · 갱신 확인 중' : ''}`;
}

export function validateGlobalSnapshot(input, now = Date.now()) {
  exact(input, ['schemaVersion','source','sourceUrl','checkedAt','values','stale','upstreamUnavailable']);
  if (input.schemaVersion !== 1 || input.source !== 'bni-global-cms' || input.sourceUrl !== 'https://bnikorea.com/ko/index') throw new Error('글로벌 통계 출처 오류');
  if (typeof input.checkedAt !== 'string' || !/(Z|[+-]\d\d:\d\d)$/.test(input.checkedAt) || !Number.isFinite(Date.parse(input.checkedAt)) || Date.parse(input.checkedAt) > now + 300000) throw new Error('글로벌 확인 시각 오류');
  exact(input.values, ['chapters','members']);
  if ((input.stale !== undefined && typeof input.stale !== 'boolean') || (input.upstreamUnavailable !== undefined && typeof input.upstreamUnavailable !== 'boolean')) throw new Error('글로벌 상태 오류');
  return {schemaVersion:1,source:'bni-global-cms',sourceUrl:input.sourceUrl,checkedAt:input.checkedAt,
    values:{chapters:integer(input.values.chapters,1,1000000),members:integer(input.values.members,1,1000000000)},
    stale:now-Date.parse(input.checkedAt)>STALE_AFTER_MS,upstreamUnavailable:input.upstreamUnavailable === true};
}
