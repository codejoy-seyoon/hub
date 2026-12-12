import { redirect } from 'next/navigation';
import { won } from '@/lib/format';
import { myHubOrders } from '@/lib/auth/order-access';
import GuestOrders from './GuestOrders';

const services:Record<string,string> = {
  store:'스토어', event:'이벤트', training:'트레이닝', reservation:'스페이스', ebook:'이북', stay:'스테이',
};
const status:Record<string,string> = {
  paid:'결제 완료', pending_payment:'결제 대기', payment_failed:'결제 실패', canceled:'취소', refunded:'환불',
};

export default async function OrdersPage(){
  if(process.env.BNI_HUB_APP!=='1')return <GuestOrders />;
  const result=await myHubOrders();
  if(result.state==='signed-out')redirect('/member?to=orders');
  return <main className="mx-auto max-w-2xl px-5 py-12">
    <h1 className="mb-3 text-2xl font-bold">내 주문</h1>
    {result.state==='trial' ? <p>테스트 Hub에서는 실제 주문 내역 조회와 결제를 지원하지 않습니다.</p>
      : result.state==='unavailable' ? <p role="alert">주문을 불러오지 못했어요. 잠시 후 다시 확인해 주세요.</p>
      : !result.orders.length ? <p>이 계정에 연결된 주문이 없습니다.</p>
      : <ul className="space-y-4">{result.orders.map(order=>
        <li className="rounded-xl border border-bni-line p-5" key={order.order_no}>
          <div className="flex justify-between"><strong>{services[order.domain] ?? '주문'}</strong>
            <span>{status[order.status] ?? '처리 중'}</span></div>
          <div className="mt-3 text-sm">{new Date(order.created_at).toLocaleDateString('ko-KR',{timeZone:'Asia/Seoul'})} · {order.order_no}</div>
          <div className="mt-2 font-bold">{won(order.total_amount)}</div>
        </li>)}</ul>}
    <a className="mt-8 inline-block text-bni-red" href="/">Hub로 돌아가기 →</a>
  </main>;
}
