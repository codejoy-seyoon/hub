import Image from 'next/image';

export const metadata={title:'208 FIELD | BNI Hub'};
export default function Field(){
  return <main className="mx-auto max-w-5xl px-5 py-8">
    <a className="text-sm text-slate-600" href="/spaces">← 스페이스</a>
    <h1 className="mt-8 text-4xl font-bold tracking-tight">208 FIELD</h1>
    <p className="mt-2 text-slate-600">서울숲포휴 208호 · 예약 일정은 준비 중입니다.</p>
    <a className="mt-6 block rounded-2xl bg-stone-50 p-5" href="/spaces/field-overview.webp" target="_blank" rel="noopener noreferrer">
      <Image className="mx-auto h-auto max-h-[60vh] w-full object-contain" src="/spaces/field-overview.webp"
        alt="208 FIELD 전체 공간과 좌석 배치를 보여주는 부감도" width={1200} height={800} priority/>
      <span className="mt-3 block text-right text-sm text-slate-600">부감도 크게 보기 ↗</span>
    </a>
  </main>;
}
