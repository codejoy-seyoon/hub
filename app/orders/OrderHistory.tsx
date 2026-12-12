'use client';

import {useState} from 'react';
import {services, statuses, totals, type History, type Purchase, type Service} from '@/lib/orders/history';
import s from './orders.module.css';

type Filter='all'|Service;
const labels={all:'전체',...services};
const kinds=Object.keys(labels) as Filter[];
const date=new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'});
const money=(value:number|null,currency='KRW')=>value===null?'금액 확인 중':value.toLocaleString('ko-KR')+(currency==='KRW'?'원':' '+currency);
const reverse=['reversed','canceled','partial','refunded'];

function Order({order:o}:{order:Purchase}){
  const returned=reverse.includes(o.status);
  return <details className={s.row}>
    <summary>
      <div className={s.name}>
        <div><b>{services[o.service]}</b> · {o.at?date.format(new Date(o.at)):'날짜 확인 중'}</div>
        <strong>{o.title}</strong>
      </div>
      <div className={s.price}>
        <span data-state={returned?'returned':o.status}>{statuses[o.status]}</span>
        <strong>{money(o.amount,o.currency)}</strong>
      </div>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
    </summary>
    <dl>
      <div><dt>주문처</dt><dd>{o.source==='pay'?'BNI Pay':'BNI Hub'}</dd></div>
      <div><dt>주문 번호</dt><dd>{o.id}</dd></div>
      {o.items.map((item,index)=><div key={index}><dt>상품</dt><dd>{item.name} × {item.quantity}</dd></div>)}
      {o.refundAt&&<div><dt>환불일</dt><dd>{date.format(new Date(o.refundAt))}</dd></div>}
      {returned&&o.status!=='canceled'&&<div><dt>환불 금액</dt><dd>{money(o.status==='refunded'?o.amount:o.refund,o.currency)}</dd></div>}
      {o.status==='partial'&&o.refund!==null&&o.amount!==null&&<div><dt>환불 후 결제액</dt><dd>{money(o.amount-o.refund,o.currency)}</dd></div>}
    </dl>
  </details>;
}

export default function OrderHistory({history,initial}:{history:History;initial:Filter}){
  const [kind,setKind]=useState<Filter>(initial);
  const [state,setState]=useState('');
  const [search,setSearch]=useState('');
  const {orders,failed}=history;
  const query=search.trim().toLowerCase();
  const matches=orders.filter(o=>(!state||o.status===state)&&(!query||
    [o.title,o.id,services[o.service],...o.items.map(i=>i.name)].some(v=>v.toLowerCase().includes(query))));
  const visible=matches.filter(o=>kind==='all'||o.service===kind);
  const sum=totals(visible);
  const unavailable=failed.length===2;
  const clear=()=>{setKind('all');setSearch('');setState('');};
  return <main className={s.page}>
    <h1>내 주문</h1>
    <p>내 계정에 연결된 BNI Pay 결제와 Hub 주문을 모아 봅니다.</p>
    {failed.length>0&&<div className={s.warning} role="alert">
      {unavailable?'주문 내역을 불러오지 못했습니다.':(failed[0]==='pay'?'BNI Pay':'Hub')+' 내역을 불러오지 못해 확인된 내역만 표시합니다.'}
      <a href="/orders">다시 시도</a>
    </div>}
    {!unavailable&&<>
      <div role="group" aria-label="서비스별 내역" className={s.filters}>
        {kinds.filter(k=>k==='all'||k===kind||k!=='other'||orders.some(o=>o.service===k)).map(k=>
          <button type="button" key={k} aria-pressed={kind===k} onClick={()=>setKind(k)}>{labels[k]}
            <span>{k==='all'?matches.length:matches.filter(o=>o.service===k).length}</span>
          </button>)}
      </div>
      <section aria-label="선택한 주문 합계" className={s.summary}>
        <div><span>{labels[kind]} 실결제액</span><strong>{money(sum.net)}</strong></div>
        <div><span>결제액</span><strong>{money(sum.paid)}</strong></div>
        <div><span>환불액</span><strong>{money(sum.refunded)}</strong></div>
      </section>
      {!!sum.uncertain&&<p>금액 또는 상태를 확인 중이거나 원화가 아닌 주문 {sum.uncertain}건은 합계에서 제외했습니다.</p>}
      <div className={s.tools}>
        <h2 aria-live="polite">주문 내역 <b>{visible.length}</b></h2>
        <input type="search" value={search} placeholder="상품명 또는 주문 번호" aria-label="주문 검색" onChange={e=>setSearch(e.target.value)}/>
        <select value={state} onChange={e=>setState(e.target.value)} aria-label="결제 상태">
          <option value="">전체 상태</option>
          {Object.entries(statuses).map(([key,label])=><option value={key} key={key}>{label}</option>)}
        </select>
      </div>
      {visible.map(o=><Order key={o.source+'/'+o.id} order={o}/>)}
      {!visible.length&&<div className={s.empty}>{orders.length?'조건에 맞는 주문이 없습니다.':'이 계정에 연결된 주문이 없습니다.'}
        {(kind!=='all'||state||search)&&<button type="button" onClick={clear}>전체 내역 보기</button>}
      </div>}
      <p className={s.note}>비회원 주문과 계정에 연결되지 않은 외부 예약은 표시되지 않습니다. 결제 대기·실패·취소 건은 합계에서 제외됩니다.</p>
    </>}
  </main>;
}
