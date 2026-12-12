import {test} from 'node:test';
import assert from 'node:assert/strict';
import {advance,calendarDays,periodLabel,todayInKorea} from '../app/training/schedule/dates.ts';

test('한국 자정과 말일, 윤년, 해가 바뀌는 날짜 이동',()=>{
  assert.equal(todayInKorea(Date.parse('2026-12-12T15:00:00Z')),'2026-12-13');
  assert.equal(advance('2026-01-31','month',1),'2026-02-28');
  assert.equal(advance('2024-03-31','month',-1),'2024-02-29');
  assert.equal(advance('2026-12-31','day',1),'2027-01-01');
  assert.equal(advance('2027-01-01','week',-1),'2026-12-25');
  assert.equal(periodLabel('2026-12-31','week'),'2026년 12/27 – 2027.1/2');
});

test('큰 달력과 작은 달력은 같은 일요일에 시작하고 마지막 토요일을 포함한다',()=>{
  const large=calendarDays('2026-06-02','month');
  const mini=calendarDays('2026-06-02','month',true);
  assert.deepEqual(mini.slice(0,large.length),large);
  assert.deepEqual([large[0],large.at(-1),large.length,mini.length],['2026-05-31','2026-07-04',35,42]);
  assert.equal(calendarDays('2026-08-12','month').length,42);
  assert.deepEqual(calendarDays('2026-06-01','week'),large.slice(0,7));
  assert.deepEqual(calendarDays('2026-06-01','day'),['2026-06-01']);
});
