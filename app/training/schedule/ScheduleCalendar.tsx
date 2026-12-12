"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { TRAININGS, trainingPast, type Training } from "@/lib/data/trainings";
import { eventsByDay } from "@/lib/data/schedule";

const DOW = ["일", "월", "화", "수", "목", "금", "토"];

// 색상만 기존 달력에서 가져온다. 날짜별 건수, 제목, 상세는 강좌 목록과 같은 자료를 사용한다.
const palette = eventsByDay();
const courses = [...TRAININGS].sort((a,b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
const month = courses[0]?.date.slice(0,7) || "2026-06";
const [year, monthNumber] = month.split("-").map(Number);
const first = new Date(Date.UTC(year, monthNumber-1, 1)).getUTCDay();
const last = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
const cells = Array.from({length: Math.ceil((first+last)/7)*7}, (_,index) => {
  const date = new Date(Date.UTC(year, monthNumber-1, 1+index-first));
  const d = date.getUTCDate(), m = date.getUTCMonth()+1;
  return {d, m, muted:m!==monthNumber, sub:d===1||index===0?m+"월":""};
});
const details:Record<number,Training[]> = {};
for(const course of courses) {
  if(course.date.startsWith(month+"-")) (details[course.day]??=[]).push(course);
}
const colorFor = (course:Training) =>
  palette[course.day]?.find(([title])=>title===course.title)?.[1] || "c-blue";

const ST_COLOR: Record<string, string> = {
  진행중: "background:#fad2cf;color:#a50e0e",
  마감임박: "background:#202124;color:#fff",
  모집중: "border:1px solid #dadce0;color:#5f6368",
};

function EventChip({ title, color }: { title: string; color: string }) {
  if (color.includes("dotstyle")) {
    return (
      <div className={`ev ${color}`}>
        <span className="d" />
        <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{title}</span>
      </div>
    );
  }
  return <div className={`ev ${color}`}>{title}</div>;
}

function TrainingCard({ e }: { e: Training }) {
  const status = trainingPast(e.date) ? "지난 강좌" : e.status;
  return (
    <div className="sdcard">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        style={{ width: "100%", aspectRatio: "4/3", objectFit: "cover", display: "block" }}
        loading="lazy"
        src={`https://images.unsplash.com/${e.img}?auto=format&fit=crop&w=520&h=390&q=80`}
        alt=""
      />
      <div style={{ padding: 18 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
          <span className="sd-badge" style={{ background: "#fdebed", color: "#c2185b" }}>
            {e.chapter}
          </span>
          <span
            className="sd-badge"
            style={cssToObj(ST_COLOR[status] || ST_COLOR["모집중"])}
          >
            {status}
          </span>
        </div>
        <h3 style={{ fontSize: 17, fontWeight: 800, margin: 0, color: "#202124", lineHeight: 1.35 }}>
          {e.title}
        </h3>
        <p style={{ fontSize: 13, color: "#5f6368", margin: "10px 0 2px" }}>👤 {e.who}</p>
        <p style={{ fontSize: 13, color: "#5f6368", margin: 0 }}>🕒 {e.time}</p>
        <Link href={`/training/${e.id}`} className="sd-apply">
          강좌 상세 보기
        </Link>
      </div>
    </div>
  );
}

function cssToObj(css: string): React.CSSProperties {
  const o: Record<string, string> = {};
  css.split(";").forEach((rule) => {
    const [k, v] = rule.split(":");
    if (!k || !v) return;
    const key = k.trim().replace(/-([a-z])/g, (_, c) => c.toUpperCase());
    o[key] = v.trim();
  });
  return o as React.CSSProperties;
}

export function ScheduleCalendar() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [view, setView] = useState<"month" | "week" | "day">("month");
  const [selectedDay, setSelectedDay] = useState(courses[0]?.day ?? 1);
  const [viewMenu, setViewMenu] = useState(false);
  const [modalDay, setModalDay] = useState<number | null>(null);
  const [carIdx, setCarIdx] = useState(0);

  const idxOfDay = (day:number) => day+first-1;
  const start = Math.floor(idxOfDay(selectedDay)/7)*7;
  const periodLabel = view==="week"
    ? `${year}년 ${cells[start].m}/${cells[start].d} – ${cells[start+6].m}/${cells[start+6].d}`
    : `${year}년 ${monthNumber}월` + (view==="day"?` ${selectedDay}일`:"");
  function openDay(day:number){
    setSelectedDay(day);
    setModalDay(day);
    setCarIdx(0);
  }
  useEffect(()=>{
    const popup=dialog.current;
    if(modalDay===null || !popup)return;
    popup.showModal();
    return ()=>popup.close();
  },[modalDay]);

  const curList = modalDay != null ? details[modalDay] ?? [] : [];

  return (
    <>
      <div className="app">
        {/* Top bar */}
        <div className="topbar" role="group" aria-label="달력 보기">
          <h2 className="period">{periodLabel}</h2>
          {view!=="month"&&<div className="move">
            {([-1,1] as const).map(step=><button type="button" key={step}
              aria-label={(step<0?"이전 ":"다음 ")+(view==="week"?"주":"날")}
              disabled={view==="week"?(step<0?start===0:start+7>=cells.length):(step<0?selectedDay===1:selectedDay===last)}
              onClick={()=>setSelectedDay(Math.max(1,Math.min(last,selectedDay+step*(view==="week"?7:1))))}>
              {step<0?"‹":"›"}
            </button>)}
          </div>}
          <div className="view-wrap" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setViewMenu(false);}}
            onKeyDown={e=>{if(e.key==="Escape")setViewMenu(false);}}>
            <button className="view-btn" aria-label="달력 표시 단위" aria-expanded={viewMenu} onClick={() => setViewMenu((v) => !v)}>
              <span>{view === "month" ? "월" : view === "week" ? "주" : "일"}</span>
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M6 9h12l-6 7z"/></svg>
            </button>
            {viewMenu && (
              <div className="view-menu">
                {(["month", "week", "day"] as const).map((v) => (
                  <button
                    key={v}
                    className={view === v ? "active" : ""}
                    onClick={() => { setView(v); setViewMenu(false); }}
                  >
                    {v === "month" ? "월" : v === "week" ? "주" : "일"}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="cal">
          {/* ===== Month ===== */}
          {view === "month" && (
            <>
              <div className="dow-row">
                <div style={{ color: "#d93025" }}>일</div>
                <div>월</div><div>화</div><div>수</div><div>목</div><div>금</div>
                <div style={{ color: "#1a73e8" }}>토</div>
              </div>
              <div className="grid" style={{gridTemplateRows:`repeat(${cells.length/7}, minmax(0,1fr))`}}>
                {cells.map((c, idx) => {
                  const isSun = idx % 7 === 0;
                  const isSat = idx % 7 === 6;
                  const numCls = isSun ? "sun" : isSat ? "sat" : "";
                  const list = !c.muted ? details[c.d] ?? [] : [];
                  return (
                    <div
                      key={idx}
                      role={c.muted?undefined:"button"} tabIndex={c.muted?undefined:0}
                      aria-label={c.muted?undefined:`${monthNumber}월 ${c.d}일 강좌 ${list.length}개`}
                      aria-haspopup={c.muted?undefined:"dialog"}
                      onKeyDown={e=>{if(!c.muted&&(e.key==="Enter"||e.key===" ")){e.preventDefault();openDay(c.d);}}}
                      className={`cell ${c.muted ? "muted" : ""} ${selectedDay === c.d && !c.muted ? "sel" : ""}`}
                      onClick={() => { if (!c.muted) openDay(c.d); }}
                    >
                      <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 2 }}>
                        {c.sub && <span style={{ fontSize: 11, color: "#70757a", marginRight: 3 }}>{c.sub}</span>}
                        <span className={`dnum ${selectedDay===c.d&&!c.muted?"today":numCls}`}>{c.d}</span>
                      </div>
                      {list.length>0&&<span className={`mobile-count ${colorFor(list[0])}`}>{list.length}건</span>}
                      <div className="evs">
                        {list.slice(0, 3).map(course => (
                          <EventChip key={course.id} title={course.title} color={colorFor(course)} />
                        ))}
                        {list.length > 3 && <div className="more">+{list.length - 3}개 더보기</div>}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {/* ===== Week ===== */}
          {view === "week" && (
            <div className="week-wrap">
              <div className="week-grid">
                {(() => {

                  return cells.slice(start, start + 7).map((c, i) => {
                    const today = !c.muted && c.d === selectedDay;
                    const wd = i === 0 ? "sun" : i === 6 ? "sat" : "";
                    const list = !c.muted ? details[c.d] ?? [] : [];
                    return (
                      <div key={i} className={`week-col ${c.muted ? "muted" : ""}`}>
                        <button type="button" disabled={c.muted}
                          className={`wch ${wd}`}
                          onClick={() => { if (!c.muted) { setSelectedDay(c.d); setView("day"); } }}
                        >
                          <div className="wd">{DOW[i]}{c.sub ? ` · ${c.sub}` : ""}</div>
                          <div className={`wn ${today ? "today" : ""}`}>{c.d}</div>
                        </button>
                        <div className="week-evs">
                          {c.muted ? (
                            <div className="week-empty">·</div>
                          ) : list.length ? (
                            list.map(course => <Link key={course.id} href={`/training/${course.id}`}><EventChip title={course.title} color={colorFor(course)} /></Link>)
                          ) : (
                            <div className="week-empty">일정 없음</div>
                          )}
                        </div>
                      </div>
                    );
                  });
                })()}
              </div>
            </div>
          )}

          {/* ===== Day ===== */}
          {view === "day" && (
            <div className="day-view">
              <div className="day-inner">
                <h3 className="day-title">
                  {selectedDay}일 ({DOW[idxOfDay(selectedDay) % 7]}) 일정
                </h3>
                {(() => {
                  const rich = details[selectedDay] ?? [];
                  if (rich.length) {
                    return rich.map((e) => (
                      <Link className="day-ev" key={e.id} href={`/training/${e.id}`}>
                        <div className="dtime">{e.time}</div>
                        <div className="dbar" />
                        <div className="dbody">
                          <h4>{e.title}</h4>
                          <p>{e.chapter} · {e.who}</p>
                          <p>{trainingPast(e.date)?"지난 강좌":e.status}</p>
                        </div>
                      </Link>
                    ));
                  }
                  return (
                    <div className="day-empty">
                      <p>예정된 일정이 없습니다.</p>
                      <p>다른 날짜를 선택해 주세요.</p>
                    </div>
                  );
                })()}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ===== Day modal ===== */}
      {modalDay != null && (
        <dialog ref={dialog} aria-labelledby="selected-day" className="modal-overlay"
          onCancel={()=>setModalDay(null)} onClick={(e) => { if (e.target === e.currentTarget) setModalDay(null); }}>
          <div className="modal-card">
            <button className="modal-close" aria-label="닫기" onClick={() => setModalDay(null)}>
              ×
            </button>
            <p className="modal-eyebrow">교육 일정</p>
            <h2 id="selected-day">{year}년 {monthNumber}월 {modalDay}일 ({DOW[idxOfDay(modalDay) % 7]})</h2>
            <div className="carousel">
              {curList.length ? (
                <TrainingCard e={curList[carIdx]} />
              ) : (
                <div className="sdcard" style={{ padding: "48px 24px", textAlign: "center" }}>
                  <p style={{ fontSize: 18, fontWeight: 700, margin: "0 0 4px", color: "#3c4043" }}>
                    예정된 트레이닝이 없습니다.
                  </p>
                  <p style={{ fontSize: 14, margin: 0, color: "#70757a" }}>다른 날짜를 선택해 주세요.</p>
                </div>
              )}
              {curList.length > 1 && (
                <>
                  <button
                    className="car-nav prev"
                    aria-label="이전"
                    onClick={() => setCarIdx((i) => (i - 1 + curList.length) % curList.length)}
                  >
                    ‹
                  </button>
                  <button
                    className="car-nav next"
                    aria-label="다음"
                    onClick={() => setCarIdx((i) => (i + 1) % curList.length)}
                  >
                    ›
                  </button>
                </>
              )}
            </div>
            {curList.length > 1 && (
              <div className="car-dots">
                {curList.map((_, i) => (
                  <span
                    key={i}
                    className={`dot ${i === carIdx ? "active" : ""}`}
                    onClick={() => setCarIdx(i)}
                  />
                ))}
              </div>
            )}
          </div>
        </dialog>
      )}
    </>
  );
}
