import {publicSchedule} from '@/lib/training/server';
import ServiceAccount from '@/components/account/ServiceAccount';
import { Suspense } from "react";
import { TrainingCheckoutClient } from "./TrainingCheckoutClient";
import { HubShell } from "@/components/HubShell";

export const metadata = { title: "수강 신청/결제 | BNI 트레이닝" };

export default async function TrainingCheckoutPage() {
  const hub=process.env.BNI_HUB_APP==='1';
  const enabled=!hub||(process.env.HUB_DEPLOYMENT_STAGE==='production'&&process.env.HUB_COMMERCE_ENABLED==='1');
  const schedule=hub?await publicSchedule():undefined;
  return (
    <HubShell><ServiceAccount />
      <Suspense fallback={<main className="mx-auto max-w-2xl px-5 py-12" />}>
        <TrainingCheckoutClient initial={schedule} enabled={enabled}/>
      </Suspense>
    </HubShell>
  );
}
