/* 같은 사진 두 겹을 맞추고 그 사이의 흰 판을 확대·축소한다. */
(function () {
  'use strict';
  var root = document.getElementById('bni-korea-entry');
  if (!root || root.dataset.initialized === 'true') return;
  root.dataset.initialized = 'true';
  var scrollArea = root.querySelector('.bni-entry-scroll');
  var stage = root.querySelector('.bni-entry-stage');
  var photo = root.querySelector('.bni-entry-photo');
  var intro = root.querySelector('.bni-entry-intro');
  var header = root.querySelector('.bni-entry-header');
  var arrival = root.querySelector('.bni-entry-arrival');
  var card = root.querySelector('.bni-entry-card');
  var arrivalTitle = arrival.querySelector('h2');
  var centerMessage = card.querySelector('.bni-entry-photo-message-center');
  var introLink = intro.querySelector('a');
  var sideCards = Array.from(root.querySelectorAll('.bni-entry-side'));
  var galleryControls = root.querySelector('.bni-entry-gallery-controls');
  var galleryButtons = Array.from(galleryControls.querySelectorAll('button'));
  var galleryIndex = 0;
  var galleryStep = 0;
  var narrowLayout = false;
  var gesture = null;
  var suppressClickUntil = 0;
  var motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var condensed = false;
  var frame = 0;
  var needsLayout = true;
  var readyFrame = 0;
  var counterTimer = 0;
  var counterDuration = 1200;
  var counters = Array.from(root.querySelectorAll('[data-count]')).map(function (number) {
    var stat = number.closest('[data-stat]');
    var text = number.querySelector('.bni-entry-count-text');
    var counter = {number:number, stat:stat, text:text, target:null, available:false, decimals:Number(number.dataset.decimals || 0), prefix:number.dataset.prefix || '', finalText:text.textContent, elapsed:0, frame:0, done:false, lastTime:null};
    number.dataset.final = counter.finalText;
    number.dataset.countState = 'unavailable';
    return counter;
  });
  root.addEventListener('bni:statistics',function(event){
    var data = event.detail;
    counters.forEach(function(counter){
      var name = counter.stat.dataset.stat;
      var metric = name === 'business' ? data.korea.business : {value:data.korea[name],decimals:0,unit:name === 'chapters' ? '\uac1c' : '\uba85'};
      var unit = counter.stat.querySelector('.bni-entry-stat-unit');
      var reader = counter.stat.querySelector('.bni-entry-sr-only');
      var available = typeof metric.value === 'number' && Number.isFinite(metric.value) && metric.value >= 0;
      if (available && counter.available && counter.target === metric.value && unit.textContent === metric.unit) return;
      var hadValue = counter.available;
      pauseCounter(counter);
      counter.available = available;
      counter.target = available ? metric.value : null;
      counter.decimals = metric.decimals;
      counter.elapsed = 0;
      counter.lastTime = null;
      counter.done = false;
      counter.finalText = available ? metric.value.toLocaleString('en-US',{minimumFractionDigits:metric.decimals,maximumFractionDigits:metric.decimals}) : '\u2014';
      counter.number.dataset.final = counter.finalText;
      counter.number.dataset.count = available ? String(metric.value) : '';
      unit.textContent = metric.unit;
      reader.textContent = available ? counter.finalText + metric.unit : '\uc218\uce58 \ud655\uc778 \uc911';
      if (!available) { counter.text.textContent='\u2014';counter.number.dataset.countState='unavailable'; }
      else if (hadValue || motion.matches) finishCounter(counter);
      else { renderCounter(counter,0);counter.number.dataset.countState='waiting'; }
    });
    ['chapters','members'].forEach(function(name){
      var value = data.global[name];
      root.querySelector('[data-global="'+name+'"]').textContent = value === null ? '\u2014' : value.toLocaleString('en-US');
    });
    root.dataset.statsState = counters.every(function(c){return c.available;}) && data.global.chapters !== null && data.global.members !== null ? 'ready' : 'partial';
    resized();
    queueCounters(1200);
  });
  try {
    var destination = new URL(root.dataset.hubUrl);
    if (destination.protocol !== 'https:' && !(['localhost','127.0.0.1'].includes(destination.hostname) && destination.protocol === 'http:')) throw new Error('Unsupported HUB URL');
    root.querySelectorAll('[data-hub-link]').forEach(function (link) { link.href = destination.href; });
  } catch (_) { /* 설정 오류 시 기존 링크를 유지한다. */ }
  function px(n) { return n.toFixed(3) + 'px'; }
  function variable(name, value) { root.style.setProperty('--' + name, value); }
  function renderCounter(counter, progress) {
    var factor = Math.pow(10,counter.decimals);
    var value = Math.floor(counter.target * progress * factor) / factor;
    counter.text.textContent = counter.prefix + value.toLocaleString('en-US',{minimumFractionDigits:counter.decimals,maximumFractionDigits:counter.decimals});
  }
  function finishCounter(counter) {
    if (!counter.available) return;
    cancelAnimationFrame(counter.frame);
    counter.frame = 0;
    counter.done = true;
    counter.text.textContent = counter.finalText;
    counter.number.dataset.countState = 'complete';
  }
  function counterVisible(counter) {
    if (!condensed || document.hidden) return false;
    var rect = counter.stat.getBoundingClientRect();
    return rect.top >= 0 && rect.bottom <= window.innerHeight && rect.left >= 0 && rect.right <= window.innerWidth;
  }
  function pauseCounter(counter) {
    if (!counter.frame) return;
    cancelAnimationFrame(counter.frame);
    counter.frame = 0;
    counter.lastTime = null;
    counter.number.dataset.countState = 'paused';
  }
  function startCounter(counter) {
    if (!counter.available || counter.done || counter.frame || !counterVisible(counter)) return;
    if (motion.matches) { finishCounter(counter); return; }
    counter.lastTime = null;
    counter.number.dataset.countState = 'running';
    function tick(now) {
      if (!counterVisible(counter)) { pauseCounter(counter); return; }
      if (counter.lastTime !== null) counter.elapsed = Math.min(counterDuration,counter.elapsed + now-counter.lastTime);
      counter.lastTime = now;
      if (counter.elapsed >= counterDuration) { finishCounter(counter); return; }
      renderCounter(counter,1-Math.pow(1-counter.elapsed/counterDuration,3));
      counter.frame = requestAnimationFrame(tick);
    }
    counter.frame = requestAnimationFrame(tick);
  }
  function queueCounters(delay) {
    clearTimeout(counterTimer);
    counterTimer = 0;
    counters.forEach(function(counter){if(!counterVisible(counter)) pauseCounter(counter);});
    if (!condensed || document.hidden) return;
    if (motion.matches) { counters.forEach(finishCounter); return; }
    if (counters.every(function(counter){return !counter.available || counter.done;})) return;
    // 사진 전환 뒤 공통 통계 영역을 한 번 재생한다. 사진 선택과는 독립적이다.
    counterTimer = setTimeout(function(){counterTimer=0;counters.forEach(startCounter);},delay);
  }
  function showGallery(index) {
    galleryIndex = Math.max(-1,Math.min(1,index));
    var enabled = condensed && narrowLayout;
    variable('gallery-x',px(enabled ? -galleryIndex*galleryStep : 0));
    galleryControls.inert = !enabled;
    galleryButtons.forEach(function(button){button.setAttribute('aria-pressed',String(Number(button.dataset.gallery) === galleryIndex));});
    sideCards.forEach(function(side,i){
      var visible = condensed && (!narrowLayout || galleryIndex === (i === 0 ? -1 : 1));
      side.inert = !visible;
      side.setAttribute('aria-hidden',String(!visible));
    });
    var centerHidden = enabled && galleryIndex !== 0;
    card.setAttribute('aria-hidden',String(centerHidden));
    centerMessage.setAttribute('aria-hidden',String(!condensed || centerHidden));
  }
  function layout() {
    root.classList.add('is-resizing');
    var w = stage.clientWidth;
    var h = stage.clientHeight;
    // CSS와 같은 기준을 쓴다. 스크롤바를 뺀 콘텐츠 폭과 혼동하지 않는다.
    var narrow = window.matchMedia('(max-width:760px)').matches;
    narrowLayout = narrow;
    if (!narrow) galleryIndex = 0;
    // offsetTop은 퇴장 전환의 transform 영향을 받지 않는다.
    var introBottom = introLink.offsetTop + introLink.offsetHeight;
    var available = narrow ? h - Math.max(320,introBottom) - 48 : h * .68;
    var fw = Math.min(narrow ? w*.84 : Math.max(300,w*.28), available/1.5, 440);
    var fh = fw*1.5;
    var x = (w-fw)/2;
    var y = h-fh-24;
    var focalY = y+fh/2;
    var gap = narrow ? 16 : Math.min(24,w*.022);
    var fitWidth = (w-48-2*gap)/2.82;
    var fitHeight = (h-Math.max(h*.32,arrival.offsetTop+arrival.offsetHeight+34)-60)/1.5;
    var sw = narrow ? Math.min(fw*.90,320,fitHeight) : Math.min(fw*.90,330,fitWidth,fitHeight);
    var sh = fh*sw/fw;
    var sy = Math.max(h*.34,arrival.offsetTop+arrival.offsetHeight+34);
    sy = Math.min(sy,h-sh-48);
    // 로고를 액자 중심에 두면서 사진 한 장이 화면의 네 가장자리를 모두 덮는다.
    var imageW = photo.naturalWidth || 2172;
    var imageH = photo.naturalHeight || 724;
    var focusX = .516;
    var focusY = .705;
    var photoScale = Math.max(w/2/(imageW*focusX),w/2/(imageW*(1-focusX)),focalY/(imageH*focusY),(h-focalY)/(imageH*(1-focusY)));
    var photoW = imageW*photoScale;
    var photoH = imageH*photoScale;
    variable('scene-w',px(w)); variable('scene-h',px(h));
    variable('frame-x',px(x)); variable('frame-y',px(y));
    variable('frame-w',px(fw)); variable('frame-h',px(fh));
    variable('frame-r',narrow ? '28px' : '30px');
    variable('focal-y',px(focalY));
    variable('photo-w',px(photoW)); variable('photo-h',px(photoH));
    variable('photo-x',px(w/2-photoW*focusX)); variable('photo-y',px(focalY-photoH*focusY));
    variable('card-scale',(sw/fw).toFixed(6));
    variable('card-dy',px(sy+sh/2-focalY));
    variable('small-w',px(sw));
    variable('metrics-w',px(sw*2.82+gap*2));
    variable('gallery-gap',px(gap));
    variable('gallery-controls-y',px(sy+sh+12));
    galleryStep = sw*.955+gap;
    variable('button-grow',(fw/sw).toFixed(6));
    variable('panel-sx',((w+100)/fw).toFixed(6));
    variable('panel-sy',((h+100)/fh).toFixed(6));
    variable('panel-dy',px(h+50-(y+fh)));
    variable('side-w',px(sw*.91)); variable('side-h',px(sh*.91));
    variable('side-y',px(sy+sh*.045));
    root.dataset.mobileMotion = narrow ? 'bni-extension' : 'desktop';
    showGallery(galleryIndex);
    needsLayout = false;
    // 처음 배치를 확정한 다음 전환을 활성화한다.
    void stage.offsetWidth;
    cancelAnimationFrame(readyFrame);
    readyFrame = requestAnimationFrame(function () {
      root.classList.remove('is-resizing');
      root.classList.add('is-ready');
    });
  }
  function setState(next) {
    if (next === condensed) return;
    condensed = next;
    root.classList.toggle('is-condensed',next);
    root.dataset.scene = next ? 'cards' : 'hero';
    root.dataset.transition = 'running';
    intro.setAttribute('aria-hidden',String(next));
    header.setAttribute('aria-hidden',String(next));
    arrival.setAttribute('aria-hidden',String(!next));
    arrival.querySelectorAll('a').forEach(function(a){a.tabIndex=next ? 0 : -1;});
    if (!next && (arrival.contains(document.activeElement) || galleryControls.contains(document.activeElement))) introLink.focus({preventScroll:true});
    showGallery(next ? galleryIndex : 0);
    queueCounters(1200);
    intro.querySelectorAll('a').forEach(function(a){a.tabIndex=next ? -1 : 0;});
    header.querySelectorAll('a').forEach(function(a){a.tabIndex=next ? -1 : 0;});
    if (next && (intro.contains(document.activeElement) || header.contains(document.activeElement))) arrivalTitle.focus({preventScroll:true});
  }
  function update() {
    frame = 0;
    if (needsLayout) layout();
    var distance = -scrollArea.getBoundingClientRect().top;
    setState(condensed ? distance > 18 : distance > 70);
    if (condensed && !counterTimer) queueCounters(120);
  }
  function schedule() { if (!frame) frame = requestAnimationFrame(update); }
  function resized() { needsLayout = true; schedule(); }
  card.addEventListener('transitionend',function(e){if(e.target === card && e.propertyName === 'transform') root.dataset.transition='complete';});
  window.addEventListener('scroll',schedule,{passive:true});
  window.addEventListener('resize',resized,{passive:true});
  window.addEventListener('pageshow',resized);
  document.addEventListener('visibilitychange',function(){queueCounters(120);});
  photo.addEventListener('load',resized);
  galleryButtons.forEach(function(button){button.addEventListener('click',function(){showGallery(Number(button.dataset.gallery));});});
  stage.addEventListener('pointerdown',function(e){
    if (condensed && narrowLayout && e.isPrimary) gesture = {x:e.clientX,y:e.clientY};
  });
  stage.addEventListener('pointerup',function(e){
    if (!gesture) return;
    var dx = e.clientX-gesture.x;
    var dy = e.clientY-gesture.y;
    gesture = null;
    if (condensed && narrowLayout && Math.abs(dx)>45 && Math.abs(dx)>Math.abs(dy)*1.4) {
      suppressClickUntil = Date.now()+400;
      showGallery(galleryIndex+(dx<0 ? 1 : -1));
    }
  });
  stage.addEventListener('pointercancel',function(){gesture=null;});
  stage.addEventListener('click',function(e){if(Date.now()<suppressClickUntil){e.preventDefault();e.stopPropagation();}},true);
  if (motion.addEventListener) motion.addEventListener('change',resized);
  if (window.ResizeObserver) new ResizeObserver(resized).observe(stage);
  root.dataset.scene = 'hero';
  update();
})();
// 하단 프롬프트: 입력창 문구를 한 글자씩 쓰고 지우며 다음 문구로 넘어간다.
(function () {
  var root = document.getElementById('bni-korea-entry');
  if (!root) return;
  var out = root.querySelector('[data-prompt-text]');
  var items = root.querySelectorAll('[data-prompt-list] li');
  if (!out || !items.length) return;
  var phrases = Array.prototype.map.call(items, function (li) { return li.textContent; });
  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var index = 0, length = phrases[0].length, deleting = true;
  if (still) {
    setInterval(function () { index = (index + 1) % phrases.length; out.textContent = phrases[index]; }, 3200);
    return;
  }
  function tick() {
    var phrase = phrases[index];
    length += deleting ? -1 : 1;
    out.textContent = phrase.slice(0, length);
    var wait = deleting ? 32 : 78;
    if (!deleting && length === phrase.length) { deleting = true; wait = 1900; }
    else if (deleting && length === 0) { deleting = false; index = (index + 1) % phrases.length; wait = 380; }
    setTimeout(tick, wait);
  }
  setTimeout(tick, 1900);
})();
// 화면 단계: 첫 화면 → 통계와 사진 → 하단 프롬프트. 휠·키보드 한 번에 한 단계씩 이동한다.
(function () {
  var root = document.getElementById('bni-korea-entry');
  if (!root) return;
  var area = root.querySelector('.bni-entry-scroll');
  var stage = root.querySelector('.bni-entry-stage');
  var prompt = root.querySelector('.bni-entry-prompt');
  if (!area || !stage || !prompt) return;
  var still = window.matchMedia('(prefers-reduced-motion: reduce)');
  var lockedUntil = 0;
  function stops() {
    var top = area.getBoundingClientRect().top + window.scrollY;
    return [top, top + area.offsetHeight - stage.offsetHeight, top + area.offsetHeight];
  }
  // 이동했으면 true. 단계 구간 밖이거나 끝에서 더 나가는 방향이면 false 로 기본 스크롤에 맡긴다.
  function step(direction) {
    var list = stops(), y = window.scrollY;
    if (y < list[0] - 2 || y > list[2] + 2) return false;
    if (Date.now() < lockedUntil) return true;
    var target = null, i;
    if (direction > 0) { for (i = 0; i < list.length; i++) if (list[i] > y + 2) { target = list[i]; break; } }
    else { for (i = list.length - 1; i >= 0; i--) if (list[i] < y - 2) { target = list[i]; break; } }
    if (target === null) return false;
    lockedUntil = Date.now() + 950;
    window.scrollTo({ top: target, behavior: still.matches ? 'auto' : 'smooth' });
    return true;
  }
  window.addEventListener('wheel', function (e) {
    if (e.ctrlKey || Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;
    if (Math.abs(e.deltaY) < 4) { if (Date.now() < lockedUntil) e.preventDefault(); return; }
    if (step(e.deltaY > 0 ? 1 : -1)) e.preventDefault();
  }, { passive: false });
  window.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    var tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target && e.target.isContentEditable)) return;
    var direction = (e.key === 'ArrowDown' || e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey)) ? 1
      : (e.key === 'ArrowUp' || e.key === 'PageUp' || (e.key === ' ' && e.shiftKey)) ? -1 : 0;
    if (direction && step(direction)) e.preventDefault();
  });
})();
