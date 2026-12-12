import { redirect } from 'next/navigation';
import { myHubOrders } from '@/lib/auth/order-access';
import { services, type Service } from '@/lib/orders/history';
import GuestOrders from './GuestOrders';
import OrderHistory from './OrderHistory';

export default async function OrdersPage({searchParams}:{searchParams:Promise<{service?:string}>}){
  if(process.env.BNI_HUB_APP!=='1')return <GuestOrders />;
  const result=await myHubOrders();
  if(result.state==='signed-out')redirect('/member?to=orders');
  if(result.state==='trial')return <main className="mx-auto max-w-2xl px-5 py-12">
    <h1 className="mb-3 text-2xl font-bold">내 주문</h1>
    <p>개발용 계정에서는 실제 주문을 볼 수 없습니다. 실제 Pay 계정으로 Hub에 로그인해 주세요.</p>
  </main>;
  const {service}=await searchParams;
  const initial=typeof service==='string'&&Object.hasOwn(services,service)?service as Service:'all';
  return <OrderHistory history={result.history} initial={initial} key={initial}/>;
}
