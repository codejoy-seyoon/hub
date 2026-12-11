// Replace only _fetchLive in the reviewed Apps Script candidate.
// Public aggregates only; no publication credential belongs in Apps Script.
function _fetchLive() {
  var response = UrlFetchApp.fetch(LIVE_URL, {
    muteHttpExceptions: true, followRedirects: false,
    headers: {'Cache-Control': 'no-cache'}
  });
  if (response.getResponseCode() !== 200) throw new Error('공통 통계 조회 실패');
  var data = JSON.parse(response.getContentText());
  var v = data.values;
  if (data.schemaVersion !== 1 || data.source !== 'bni-connect' || data.preview !== false
      || !data.verification || data.verification.passed !== true || !v
      || !Number.isInteger(v.chapters) || v.chapters <= 0
      || !Number.isInteger(v.members) || v.members <= 0
      || !Number.isInteger(v.businessEok) || v.businessEok < 0
      || v.averageChapterSize !== Math.round(v.members / v.chapters * 10) / 10
      || !data.period || data.period.businessFrom !== '2018-01-01') {
    throw new Error('검증된 운영 통계 형식이 아닙니다.');
  }
  var time = new Date(data.collectedAt);
  if (!isFinite(time.getTime()) || time.getTime() > Date.now() + 300000) throw new Error('집계 시각 오류');
  var day = Utilities.formatDate(time, 'Asia/Seoul', 'yyyy-MM-dd');
  if (data.period.membershipAsOf !== day || data.period.businessThrough !== day.slice(0,7)) throw new Error('집계 기간 오류');
  return {chapter:v.chapters,membership:v.members,chapterSize:v.averageChapterSize,
    business:v.businessEok,membershipAsOf:day,collectedAt:data.collectedAt};
}
