import assert from 'node:assert/strict';
import test from 'node:test';
import {payPurchase,storePurchase,splitHistory,totals} from '../lib/orders/history.ts';

const pay={bubble_id:'p',user_id:'owner',is_delete:'아니오',form_membership_id:'form',amount_result:75000,
  status_payment:'결제 완료',success_at:'2026-11-14T00:00:00Z'};
const shop={order_no:'s',user_id:'linked',domain:'training',status:'paid',currency:'KRW',paid_amount:14000,
  created_at:'2026-12-08T00:00:00Z',order_items:[{product_name:'강좌',quantity:1}]};
const p=(overrides={})=>payPurchase({...pay,...overrides},'owner');
const s=(overrides={})=>storePurchase({...shop,...overrides},'linked');

test('다른 사람, 삭제, 비회원, 식별 불가 기록은 제외한다',()=>{
  assert.equal(p({user_id:'other'}),null);
  assert.equal(p({is_delete:'예'}),null);
  assert.equal(s({user_id:null}),null);
  assert.equal(s({user_id:'owner'}),null);
  assert.equal(s({order_no:''}),null);
});
test('서비스와 상품을 표시하고 한 원장에서 같은 번호를 중복 집계하지 않는다',()=>{
  const done=value=>({status:'fulfilled',value});
  const history=splitHistory([done([p(),null,p()]),done([s()])]);
  assert.deepEqual(history.orders.map(o=>o.service),['training','membership']);
  assert.equal(history.orders[0].title,'강좌');
  assert.deepEqual(totals(history.orders),{net:89000,paid:89000,refunded:0,uncertain:0});
  assert.equal(p({form_membership_id:null}).service,'pay');
});
test('전액·부분 환불을 빼고 대기·실패·취소·불명확한 결제를 합계에 넣지 않는다',()=>{
  const rows=[s({status:'refunded'}),p({refund_amount:5000}),p({status_payment:'결제 대기'}),
    s({status:'payment_failed'}),s({status:'canceled'}),p({status_payment:'취소/환불'}),
    s({status:'partially_refunded'}),s({currency:'USD'}),p({amount_result:null})];
  assert.equal(rows[1].status,'partial');
  assert.deepEqual(totals(rows),{paid:89000,refunded:19000,net:70000,uncertain:4});
});
test('한쪽 조회에 실패해도 다른 쪽은 보이고 실패와 빈 내역을 구별한다',()=>{
  const result=splitHistory([{status:'rejected',reason:'test'},{status:'fulfilled',value:[s()]}]);
  assert.deepEqual(result.failed,['pay']);
  assert.deepEqual(result.orders,[s()]);
});
