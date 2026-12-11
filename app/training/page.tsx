import Link from "next/link";
import { Hero } from "@/components/Hero";
import { SectionHeading } from "@/components/SectionHeading";
import { TrainingShell } from "@/components/training/TrainingShell";

export const metadata = {
  title: "BNI KOREA TRAINING | 배움을 실천으로",
  description: "BNI 멤버의 성장을 돕는 트레이닝. 교육 일정과 강좌, 교육 소식을 한곳에서 확인하세요.",
};

/* ===== 데이터 (legacy/index.html) ===== */
const SERVICES = [
  {
    href: "/training/schedule",
    emoji: "🗓️",
    title: "교육 일정",
    desc: "캘린더에서 교육과 챕터별 일정을 확인하세요.",
  },
  {
    href: "/training/programs",
    emoji: "🎓",
    title: "강좌 목록",
    desc: "나에게 필요한 트레이닝 프로그램과 내용을 살펴보세요.",
  },
  {
    href: "/training/news",
    emoji: "📣",
    title: "교육 소식",
    desc: "교육과 트레이닝에 관한 소식과 안내를 확인하세요.",
  },
  {
    href: "/orders",
    emoji: "📋",
    title: "신청·주문 조회",
    desc: "신청한 내역과 결제 상태를 확인하세요.",
  },
];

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
      <h1 className="sr-only">BNI 코리아 트레이닝</h1>
      <Hero training ctaHref="/training/schedule" ctaLabel="교육 일정 보기" />

      {/* ===== 통합 서비스 ===== */}
      <section className="wrap py-20" id="services">
        <SectionHeading
          eyebrow="Training"
          title="배움의 시작부터 실천까지"
          sub="교육 일정과 강좌, 필요한 안내를 한곳에서 확인하세요."
        />
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {SERVICES.map((s) => (
            <Link
              key={s.href}
              href={s.href}
              className="card block p-8 transition hover:-translate-y-1"
            >
              <div className="mb-5 grid h-14 w-14 place-items-center rounded-2xl bg-red-soft text-3xl">
                {s.emoji}
              </div>
              <h3 className="text-xl font-extrabold">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-body">{s.desc}</p>
              <p className="mt-5 text-sm font-bold text-red">바로가기</p>
            </Link>
          ))}
        </div>
      </section>

      {/* ===== Intro ===== */}
      <section className="wrap pb-16">
        <div className="grid items-center gap-10 md:grid-cols-2 md:gap-16">
          <h2 className="text-3xl font-extrabold leading-snug md:text-[40px]">
            <span className="text-red">Changing the Way</span>
            <br />
            the World Does Business
          </h2>
          <div>
            <p className="text-lg leading-relaxed text-body">
              BNI 트레이닝은 멤버의 배움을 실제 활동으로 연결합니다.
              네트워킹과 레퍼럴의 원리를 배우고, 챕터와 비즈니스에서 실천하며
              함께 성장해 보세요.
            </p>
            <div className="relative mt-8 overflow-hidden rounded-2xl">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                className="h-56 w-full object-cover"
                src="https://images.unsplash.com/photo-1556761175-5973dc0f32e7?auto=format&fit=crop&w=900&h=500&q=80"
                alt=""
              />
            </div>
          </div>
        </div>
      </section>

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
