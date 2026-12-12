import test from 'node:test';
import assert from 'node:assert/strict';
import {testLibraryMember} from '../lib/auth/library-membership.ts';
import {channels,channelById,canViewChannel,libraryAudience} from '../lib/library/model.ts';

const order={user_id:'member-a',bubble_id:'order-a',status_payment:'결제 완료',is_delete:'아니오',
  success_at:'2026-12-12T01:00:00Z',refund_at:null,refund_amount:null,form_membership_id:null,form_renewal_id:'form-a'};
const form={user_id:order.user_id,order_id:order.bubble_id,bubble_id:order.form_renewal_id,status_submit:'제출 완료',is_delete:'아니오'};
const access=(o={},f={})=>testLibraryMember('member-a',{name:'시험 계정'},{...order,...o},{...form,...f});
test('본인이 제출하고 결제한 가입 또는 갱신은 일반 자료실만 바로 열린다',()=>{
  assert.deepEqual(access().permissions,['hub.member']);
  assert.deepEqual(access({form_membership_id:'form-a',form_renewal_id:null}).permissions,['hub.member']);
});
test('결제 취소·부분 환불·삭제·미제출·다른 회원의 주문은 열리지 않는다',()=>{
  for(const o of [{user_id:'other'},{status_payment:'결제 준비'},{status_payment:'취소/환불'},{is_delete:'네'},
    {refund_amount:1},{refund_at:'2026-12-12'},{success_at:null},{form_membership_id:'other'},{form_renewal_id:null}]){
    assert.equal(access(o).allowed,false);
  }
  for(const f of [{status_submit:'작성 중'},{user_id:'other'},{order_id:'other'},{is_delete:'네'},{bubble_id:'other'}]){
    assert.equal(access({},f).allowed,false);
  }
  assert.equal(testLibraryMember('member-a',{},null,null).allowed,false);
});
test('일반 자료와 임원·본부 전용 자료를 구분하고 지정한 채널만 허용한다',()=>{
  for(const id of ['common','region-0','templates','questions'])assert.ok(canViewChannel(channelById(id)));
  for(const item of channels.filter(c=>c.space==='hq'&&c.id!=='common'))assert.ok(!canViewChannel(item));
  for(const id of ['leadership','membership','door','pr']){
    assert.equal(libraryAudience(channelById(id)),'executive');
    assert.ok(canViewChannel(channelById(id),id));
    assert.ok(!canViewChannel(channelById(id),'other'));
  }
  for(const id of ['ntt','dna','operations','gst'])assert.ok(!canViewChannel(channelById(id),id));
});
