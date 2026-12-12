import Link from "next/link";
import {publicSchedule} from "@/lib/training/server";
import {programListUrl} from "@/lib/training/calendar";
import { notFound,redirect } from "next/navigation";
import { getTraining, trainingImg, trainingPast } from "@/lib/data/trainings";
import { won } from "@/lib/format";
import { HubShell } from "@/components/HubShell";

export default async function TrainingDetailPage({
  params,searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{course?:string}>;
}) {
  const { id } = await params;
  const {course}=await searchParams;
  if(process.env.BNI_HUB_APP==='1'){
    const schedule=await publicSchedule();
    const event=schedule.items.find(t=>t.id===id);
    if(!event)notFound();
    if(event.revision)redirect('/training/schedule/'+event.id);
  }
  const t = getTraining(id);
  if (!t) notFound();
  const past=trainingPast(t.date);

  return (
    <HubShell>
    <main className="mx-auto max-w-4xl px-5 py-10">
      <nav className="mb-6 text-sm text-bni-body">
        <Link href="/training" className="hover:text-bni-red">트레이닝</Link>
        <span className="mx-2">/</span>
        <span className="font-semibold text-bni-ink">{t.title}</span>
      </nav>

      <div className="overflow-hidden rounded-2xl border border-bni-line">
        <div className="aspect-video overflow-hidden bg-bni-soft">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={trainingImg(t.img, 1000)} alt={t.title} className="h-full w-full object-cover" />
        </div>
        <div className="p-6">
          <h1 className="text-2xl font-extrabold">{t.title}</h1>
          <dl className="mt-5 grid grid-cols-2 gap-y-3 text-sm">
            <Field k="챕터" v={t.chapter} />
            <Field k="강사" v={t.who} />
            <Field k="일시" v={`${t.date} ${t.time}`} />
            <Field k="정원" v={`${t.capacity}명`} />
            <Field k="모집상태" v={past?"지난 강좌":t.status} />
            <Field k="수강료" v={won(t.price)} />
          </dl>

          <Link
            href={past?programListUrl(course):`/training/checkout?trainingId=${t.id}`}
            className="mt-7 inline-flex h-13 w-full items-center justify-center rounded-xl bg-bni-ink py-3.5 font-bold text-white transition hover:opacity-90"
          >
            {past?"교육 과정으로 돌아가기":"수강 신청하기"}
          </Link>
        </div>
      </div>
    </main>
    </HubShell>
  );
}

function Field({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <dt className="text-bni-body">{k}</dt>
      <dd className="font-semibold">{v}</dd>
    </div>
  );
}
