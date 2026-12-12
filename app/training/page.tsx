import Link from "next/link";
import { SectionHeading } from "@/components/SectionHeading";
import { TrainingShell } from "@/components/training/TrainingShell";

export const metadata = {
  title: "BNI KOREA TRAINING | 배움을 실천으로",
  description: "BNI 멤버의 성장을 돕는 트레이닝. 교육 일정과 강좌, 교육 소식을 한곳에서 확인하세요.",
};

/* ===== 데이터 (legacy/index.html) ===== */

const PROGRAMS = [
  {
    t: "Member Success Program",
    k: "MSP",
    d: "신규 멤버가 BNI 시스템에 빠르게 적응하고 성과를 내도록 돕는 기본 트레이닝.",
    img: "photo-1517245386807-bb43f82c33c4",
  },
  {
    t: "PowerTeam Program",
    k: "파워팀",
    d: "업종별 협업 팀을 구성해 멤버 간 레퍼럴 시너지를 극대화합니다.",
    img: "photo-1600880292203-757bb62b4baf",
  },
  {
    t: "Custom Sales Team Building",
    k: "맞춤 영업팀",
    d: "멤버 네트워크를 나만의 외부 영업팀처럼 운영하는 전략을 배웁니다.",
    img: "photo-1521737604893-d14cc237f11d",
  },
  {
    t: "Lifestyle Integration",
    k: "라이프스타일",
    d: "비즈니스와 삶을 연결해 지속 가능한 네트워킹 습관을 만듭니다.",
    img: "photo-1543269865-cbf427effbad",
  },
];

const STEPS = [
  { n: "1", t: "교육 찾기", d: "일정과 프로그램을 살펴보고 필요한 배움을 찾습니다." },
  { n: "2", t: "참여 준비하기", d: "교육별 대상과 신청 방법, 준비 사항을 확인합니다." },
  { n: "3", t: "배움을 실천하기", d: "배운 내용을 챕터와 비즈니스 활동에서 실천합니다." },
];

export default function TrainingHome() {
  return (
    <TrainingShell>
      <main id="training-main">
      <div className="mx-auto max-w-6xl px-5 pt-7 pb-12">
        <div className="relative overflow-hidden rounded-2xl bg-slate-900 text-white">
          <img className="absolute inset-0 h-full w-full object-cover object-center" src="https://images.unsplash.com/photo-1556761175-5973dc0f32e7?auto=format&fit=crop&w=1300&q=80" alt="" />
          <div className="relative bg-gradient-to-r from-slate-950/90 via-slate-950/55 to-slate-950/10 px-7 py-10 sm:px-12 sm:py-14">
            <h2 className="text-3xl font-bold leading-tight tracking-tight sm:text-4xl">챕터에서 바로 쓰는<br />비즈니스 교육</h2>
            <p className="mt-4 max-w-sm text-sm leading-6 text-white/90 sm:text-base">첫 미팅 준비부터 협업 팀 구성까지,<br/>지금 필요한 강좌를 찾아보세요.</p>
            <Link className="mt-6 inline-flex items-center gap-4 rounded-full bg-white px-5 py-3 text-sm font-bold !text-slate-900" href="/training/programs">강좌 살펴보기 <span aria-hidden="true">→</span></Link>
          </div>
        </div>
      </div>


      {/* ===== Programs ===== */}
      <section className="wrap py-20">
        <SectionHeading
          eyebrow="Programs"
          title="BNI 핵심 프로그램"
          sub="멤버의 성장을 단계별로 이끄는 4가지 프로그램입니다."
        />
        <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-4">
          {PROGRAMS.map((c) => (
            <article key={c.t} className="card block">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                loading="lazy"
                style={{ width: "100%", aspectRatio: "4 / 3", objectFit: "cover" }}
                src={`https://images.unsplash.com/${c.img}?auto=format&fit=crop&w=700&h=525&q=80`}
                alt=""
              />
              <div className="p-6">
                <span className="mb-3 inline-block rounded-full bg-red-soft px-3 py-1 text-xs font-bold text-red">
                  {c.k}
                </span>
                <h3 className="font-extrabold leading-snug">{c.t}</h3>
                <p className="mt-3 text-sm leading-relaxed text-body">{c.d}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* ===== 3 Steps ===== */}
      <section className="bg-ink text-white">
        <div className="wrap py-20 text-center">
          <h2 className="text-3xl font-extrabold md:text-4xl">
            3단계로 시작하세요
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-white/70">
            지금 필요한 배움을 찾고, 다음 활동에서 실천해 보세요.
          </p>
          <div className="mt-14 grid gap-8 text-left md:grid-cols-3">
            {STEPS.map((s) => (
              <div
                key={s.n}
                className="rounded-2xl border border-white/10 bg-white/5 p-8"
              >
                <p className="text-5xl font-black text-red">{s.n}</p>
                <h3 className="mt-3 text-xl font-bold">{s.t}</h3>
                <p className="mt-2 text-white/70">{s.d}</p>
              </div>
            ))}
          </div>
          <div className="mt-14">
            <Link className="btn btn-red" href="/training/programs">
              강좌 살펴보기
            </Link>
          </div>
        </div>
      </section>
      </main>
    </TrainingShell>
  );
}
