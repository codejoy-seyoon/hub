/* Read the existing CMS outputs. Never replace their source blocks or formulas. */
(function (factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) { module.exports = factory(); return; }
  var api = factory();
  var root = document.getElementById('bni-korea-entry');
  if (!root || root.dataset.statsBound === 'true') return;
  root.dataset.statsBound = 'true';
  var previous = '';
  var timer = 0;
  var feedTimer = 0;
  var remote = null;
  var failed = false;
  var pending = false;
  var lastRequest = 0;
  var controller = null;
  var globalRemote = null, globalPending = false, globalLastRequest = 0, globalController = null, globalFailed = false;
  var status = root.querySelector ? root.querySelector('[data-statistics-status]') : null;
  function refresh() {
    var data = api.read(window, document);
    if (globalRemote) {
      data.global = {chapters:globalRemote.values.chapters,members:globalRemote.values.members};
      root.dataset.globalStatisticsSource = 'cms-live-feed';
      var globalLabel = root.querySelector ? root.querySelector('.bni-entry-global') : null;
      if (globalLabel) globalLabel.title = 'BNI 공식 홈페이지 글로벌 수치 · ' + new Date(globalRemote.checkedAt).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'}) + ' 확인' + (globalFailed || globalRemote.upstreamUnavailable || globalRemote.stale ? ' · 최신 확인 지연' : '');
    }
    if (remote) {
      data.korea = {chapters:remote.values.chapters,members:remote.values.members,business:api.business(remote.values.businessEok)};
      if (status) {
        status.textContent = window.BNIStatistics.snapshotStatus(remote,failed);
        status.title = '비즈니스 성과: ' + remote.period.businessFrom + ' ~ ' + remote.period.businessThrough + ' 누적';
      }
      root.dataset.statisticsSource = 'cloudflare';
    } else {
      if (status) status.textContent = root.dataset.preview === 'true' ? '미리보기 자료 · 운영 통계 연결 전' : (data.korea.chapters !== null ? 'Connect 저장값 · 집계 시각 확인 중' : '통계 연결을 확인하고 있습니다.');
      root.dataset.statisticsSource = 'cms-fallback';
    }
    var signature = JSON.stringify(data);
    if (signature === previous) return;
    previous = signature;
    root.dispatchEvent(new CustomEvent('bni:statistics', {detail: data}));
  }
  async function fetchStatistics() {
    if (!root.dataset.statisticsUrl || !window.BNIStatistics || document.hidden || pending || Date.now()-lastRequest<15000) return;
    pending = true;lastRequest = Date.now();
    controller = new AbortController();
    var timeout = setTimeout(function(){controller.abort();},8000);
    try {
      var url = new URL(root.dataset.statisticsUrl);
      var local = ['127.0.0.1','localhost'].includes(url.hostname) && root.dataset.preview === 'true';
      if (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) throw new Error('Invalid statistics URL');
      var response = await fetch(url.href,{cache:'no-store',credentials:'omit',redirect:'error',signal:controller.signal});
      if (!response.ok) throw new Error('Statistics unavailable');
      var value = window.BNIStatistics.validateSnapshot(await response.json(),Date.now(),root.dataset.preview === 'true');
      if (!remote || Date.parse(value.collectedAt)>=Date.parse(remote.collectedAt)) remote=value;
      failed = false;
    } catch (_) { failed = true; }
    finally {clearTimeout(timeout);pending=false;refresh();}
  }
  async function fetchGlobalStatistics() {
    if (!root.dataset.globalStatisticsUrl || !window.BNIStatistics || document.hidden || globalPending || Date.now()-globalLastRequest<15000) return;
    globalPending=true;globalLastRequest=Date.now();
    globalController=new AbortController();
    var timeout=setTimeout(function(){globalController.abort();},8000);
    try {
      var url=new URL(root.dataset.globalStatisticsUrl);
      if (url.protocol !== 'https:') throw new Error('Invalid global URL');
      var response=await fetch(url.href,{cache:'no-store',credentials:'omit',redirect:'error',signal:globalController.signal});
      if (!response.ok) throw new Error('Global statistics unavailable');
      var value=window.BNIStatistics.validateGlobalSnapshot(await response.json());
      if (!globalRemote || Date.parse(value.checkedAt)>=Date.parse(globalRemote.checkedAt)) globalRemote=value;
      globalFailed=false;
    } catch (_) {globalFailed=true;}
    finally {clearTimeout(timeout);globalPending=false;refresh();}
  }
  function resume() {
    clearInterval(timer);
    clearInterval(feedTimer);
    refresh();
    timer = setInterval(function () { if (!document.hidden) refresh(); }, 1000);
    fetchStatistics();
    fetchGlobalStatistics();
    feedTimer = setInterval(function(){fetchStatistics();fetchGlobalStatistics();},300000);
  }
  window.addEventListener('pagehide', function () { clearInterval(timer);clearInterval(feedTimer);if(controller)controller.abort();if(globalController)globalController.abort(); });
  window.addEventListener('pageshow', resume);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) {refresh();fetchStatistics();fetchGlobalStatistics();} });
  resume();
})(function () {
  'use strict';
  function parse(value) {
    if (typeof value === 'number') return Number.isFinite(value) && value >= 0 ? value : null;
    if (typeof value !== 'string' || !value.trim()) return null;
    var text = value.trim().replace(/,/g, '');
    var match = text.match(/^(\d+(?:\.\d+)?)\s*([KMB])?$/i);
    if (!match) return null;
    var multiplier = {K:1000, M:1000000, B:1000000000};
    var number = Number(match[1]) * (multiplier[(match[2] || '').toUpperCase()] || 1);
    return Number.isFinite(number) ? number : null;
  }
  function integer(value) {
    var result = parse(value);
    return result !== null && Number.isSafeInteger(result) ? result : null;
  }
  function globalValue(item) {
    var element = item.querySelector('.bni-global-stats__value');
    if (!element) return null;
    // A widget may count upward visually; use its target when supplied.
    var target = element.getAttribute('data-value');
    if (target !== null) {
      var suffix = element.getAttribute('data-suffix') || '';
      return integer(target + (/^[KMB]$/i.test(suffix) ? suffix : ''));
    }
    return integer(element.textContent);
  }
  function read(scope, doc) {
    var global = {chapters:null, members:null};
    Array.from(doc.querySelectorAll('.bni-global-stats__item')).forEach(function (item) {
      var label = item.querySelector('.bni-global-stats__label');
      var text = label ? label.textContent.trim() : '';
      if (text === '\ucc55\ud130' && global.chapters === null) global.chapters = globalValue(item);
      if (text === '\ud68c\uc6d0' && global.members === null) global.members = globalValue(item);
    });
    return {
      korea:{chapters:integer(scope.kchapterValue), members:integer(scope.kmembershipValue), business:business(parse(scope.kbusinessValue))},
      global:global
    };
  }
  function business(eok) {
    if (eok === null) return {value:null, decimals:2, unit:'\uc870 \uc6d0'};
    return eok >= 10000
      ? {value:Number((eok / 10000).toFixed(2)), decimals:2, unit:'\uc870 \uc6d0'}
      : {value:eok, decimals:Number.isInteger(eok) ? 0 : 2, unit:'\uc5b5 \uc6d0'};
  }
  return {parse:parse, read:read, business:business};
});
