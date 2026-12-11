const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const api = require('../design/cms-entry/stats-source.js');
function item(label, text, target = null, suffix = '') {
  return {querySelector(selector) {
    if (selector.endsWith('__label')) return {textContent:label};
    return {textContent:text,getAttribute(name){return name === 'data-value' ? target : suffix;}};
  }};
}
function doc(items) { return {querySelectorAll(){return items;}}; }
test('기존 CMS 값·영문 축약 단위를 읽고 원본을 변경하지 않는다',()=>{
  const source = Object.freeze({kchapterValue:99,kmembershipValue:3390,kbusinessValue:19256});
  const result = api.read(source,doc([item('챕터','10945'),item('회원','299K'),item('회원 추천','13.1M')]));
  assert.deepEqual(result,{korea:{chapters:99,members:3390,business:{value:1.93,decimals:2,unit:'조 원'}},global:{chapters:10945,members:299000}});
});
test('결측·빈 값·잘못된 값은 0으로 위장하지 않는다',()=>{
  for (const value of [null,undefined,'',' ',false,NaN,Infinity,-1,'299명','<script>']) assert.equal(api.parse(value),null);
  const result = api.read({},doc([]));
  assert.equal(result.korea.chapters,null);
  assert.equal(result.korea.business.value,null);
  assert.equal(result.global.members,null);
});
test('0은 유효한 수치이며 금액 단위 경계를 올바르게 바꾼다',()=>{
  assert.equal(api.parse(0),0);
  assert.deepEqual(api.business(0),{value:0,decimals:0,unit:'억 원'});
  assert.deepEqual(api.business(9999),{value:9999,decimals:0,unit:'억 원'});
  assert.deepEqual(api.business(10000),{value:1,decimals:2,unit:'조 원'});
});
test('카운트업 중간값 대신 위젯 목표값을 읽는다',()=>{
  const result = api.read({},doc([item('회원','0','299','K'),item('챕터','3','10945')]));
  assert.equal(result.global.members,299000);
  assert.equal(result.global.chapters,10945);
});
test('늦게 도착한 원본과 후속 변경·원본 제거를 감지한다',()=>{
  const events = [];
  const intervals = new Map();
  let id = 0;
  const root = {dataset:{},dispatchEvent(event){events.push(event.detail);}};
  const source = {addEventListener(){}};
  const document = {...doc([]),hidden:false,getElementById(){return root;},addEventListener(){}};
  vm.runInNewContext(fs.readFileSync(require.resolve('../design/cms-entry/stats-source.js'),'utf8'),{
    window:source,document,CustomEvent:class{constructor(type,options){this.detail=options.detail;}},
    setInterval(fn){intervals.set(++id,fn);return id;},clearInterval(key){intervals.delete(key);}
  });
  assert.equal(events.at(-1).korea.members,null);
  Object.assign(source,{kchapterValue:99,kmembershipValue:3390,kbusinessValue:19256});
  document.querySelectorAll=()=>[item('챕터','10945'),item('회원','299K')];
  intervals.forEach(fn=>fn());
  assert.equal(events.at(-1).korea.members,3390);
  const count=events.length;
  intervals.forEach(fn=>fn());
  assert.equal(events.length,count);
  source.kmembershipValue=3412;
  intervals.forEach(fn=>fn());
  assert.equal(events.at(-1).korea.members,3412);
  delete source.kmembershipValue;
  intervals.forEach(fn=>fn());
  assert.equal(events.at(-1).korea.members,null);
});
test('운영 삽입 코드에는 미리보기 수치를 넣지 않는다',()=>{
  const bundle = fs.readFileSync(require.resolve('../design/cms-entry/cms-content.html'),'utf8');
  assert.doesNotMatch(bundle,/data-count="\d|var kchapterValue\s*=|var kmembershipValue\s*=|bni-preview-source/);
  assert.match(bundle,/bni:statistics/);
});
