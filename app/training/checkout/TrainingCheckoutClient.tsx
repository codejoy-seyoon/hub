"use client";

import {attendees,eventTime,type CalendarData} from '@/lib/training/calendar';
import {useSchedule} from '../schedule/useSchedule';
import {Registration,useRegistrationState} from '../schedule/Registration';
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { getTraining } from "@/lib/data/trainings";
import { won } from "@/lib/format";
import { CheckoutPanel } from "@/components/CheckoutPanel";
import type { Customer, OrderRequest } from "@/lib/catalog";

export function TrainingCheckoutClient({initial,enabled}:{initial?:CalendarData;enabled:boolean}) {
  return initial?<CalendarCheckout initial={initial} enabled={enabled}/>:<Checkout enabled={enabled}/>;
}
function CalendarCheckout({initial,enabled}:{initial:CalendarData;enabled:boolean}){
  const {data}=useSchedule(initial);
  const id=useSearchParams().get('trainingId');
  const item=data.items.find(t=>t.id===id);
  const count=item?attendees(data,item.id):null;
  const open=useRegistrationState(item,count)==='open';
  if(!item)return <p className="p-8">신청할 교육 일정을 찾을 수 없습니다. <Link href="/training/schedule">교육 일정 보기</Link></p>;

  return <div className="mx-auto max-w-2xl px-5">
    <Registration item={item} count={count} checkout/>
    <fieldset disabled={!open} style={{minWidth:0,opacity:open?1:.58}} inert={!open}>
      <Checkout key={item.id+'-'+item.price} enabled={enabled&&open}
        scheduled={{...item,price:item.price??0,time:eventTime(item)}}/>
    </fieldset>
  </div>;
}
function Checkout({scheduled,enabled}:{scheduled?:{id:string;title:string;who:string;chapter:string;time:string;date:string;price:number};enabled:boolean}) {
  const sp = useSearchParams();
  const trainingId = sp.get("trainingId") ?? "";
  const t = scheduled??getTraining(trainingId);

  if (!t) {
    return (
      <main className="mx-auto max-w-2xl px-5 py-16">
        <h1 className="mb-3 text-2xl font-extrabold">트레이닝을 찾을 수 없습니다</h1>
        <Link href="/training" className="font-semibold text-bni-red">트레이닝으로 돌아가기</Link>
      </main>
    );
  }

  const makeRequest = (customer: Customer): OrderRequest => ({
    domain: "training",
    customer,
    trainingId: t.id,
  });

  const summary = (
    <section className="rounded-2xl border border-bni-line p-5">
      <h2 className="mb-4 text-lg font-bold">수강 신청</h2>
      <dl className="grid gap-2 text-sm">
        <div className="flex justify-between"><dt className="text-bni-body">과정</dt><dd className="font-semibold">{t.title}</dd></div>
        <div className="flex justify-between"><dt className="text-bni-body">챕터/강사</dt><dd>{t.chapter} · {t.who}</dd></div>
        <div className="flex justify-between"><dt className="text-bni-body">일시</dt><dd>{t.date} {t.time}</dd></div>
        <div className="mt-2 flex justify-between border-t border-bni-line pt-3 text-base font-extrabold"><dt>수강료</dt><dd className="text-bni-red">{won(t.price)}</dd></div>
      </dl>
    </section>
  );

  return (
    <main className="mx-auto max-w-2xl px-5 py-12">
      <h1 className="mb-6 text-2xl font-extrabold">수강 신청 / 결제</h1>
      <CheckoutPanel disabledReason={enabled?undefined:'현재 결제를 진행할 수 없습니다.'} makeRequest={makeRequest} amount={t.price} summary={summary} />
    </main>
  );
}
