import { Hero } from "@/components/Hero";
import { SectionHeading } from "@/components/SectionHeading";
import { TrainingShell } from "@/components/training/TrainingShell";
import styles from "./home.module.css";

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

export default function TrainingHome() {
  return (
    <TrainingShell>
      <main id="training-main" className={styles.home}>
      <h1 className="sr-only">BNI 코리아 트레이닝</h1>
      <Hero training ctaHref="/training/schedule" ctaLabel="교육 일정 보기" />

      {/* ===== Intro ===== */}
      <section className="wrap pt-12 md:pt-20">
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
      <section className="wrap py-12 md:py-20">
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
      </main>
    </TrainingShell>
  );
}
