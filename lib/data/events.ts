/* ============================================================
   BNI Event — 이벤트 허브(event.bnikorea.com) 행사 목록
   - 행사 하나 = 코드 하나(약칭+연도 두 자리). 주소는 event.bnikorea.com/<코드>
   - 페이지 내용과 판매 정보를 나눈다. 여기에는 판매 정보(티켓·가격·상태)만 둔다.
   - 행사가 끝나도 항목을 지우지 않는다(주소를 살려 두고 구매만 끈다).
   ============================================================ */

export type EventStatus =
  | "upcoming" // 예정: 안내만, 구매 꺼짐
  | "on_sale" // 판매 중
  | "sold_out" // 판매 마감
  | "ended"; // 종료(보관)

export type EventTicket = {
  id: string;
  /** 결제창·영수증에 찍히는 이름(영문) */
  name: string;
  /** 화면에 함께 보여 주는 한글 이름 */
  nameKo: string;
  /** 가격. 통화는 currency(없으면 원화). 달러는 달러 단위 숫자(480 = USD 480.00). */
  price: number;
  /** 결제 통화. 국내용은 원화(KRW), 국외용은 달러(USD) — 토스 MID 가 통화별로 나뉜다. */
  currency?: "KRW" | "USD";
  /** 카페24 상품코드(출처 추적용) */
  sku?: string;
  /** 대표 이미지와 상세 이미지(public 아래 경로) */
  image?: string;
  detailImages?: string[];
  /** 티켓 카드 머리에 크게 쓰는 짧은 이름(대문자 표기). 없으면 name. */
  tier?: string;
  /** 한 주문에서 살 수 있는 최대 수량 */
  maxQuantity: number;
  /** 누구에게 파는 상품인가. 국내용은 국내 결제수단, 국외용은 해외카드 결제창(영문)이 뜬다. 없으면 국내용. */
  audience?: EventAudience;
  /** 가격 카드에 보여 줄 한 줄 설명과 포함 내역(국문/영문). ok=false 는 「불포함」 표시. */
  summary?: { ko: string; en: string };
  features?: { ko: string; en: string; ok?: boolean }[];
};

export type EventAudience = "domestic" | "international";
export function audienceOf(ticket: EventTicket): EventAudience {
  return ticket.audience ?? "domestic";
}
export function currencyOf(ticket: EventTicket): "KRW" | "USD" {
  return ticket.currency ?? "KRW";
}

export type EventInfo = {
  code: string;
  /** 예전에 쓰던 행사 코드. 그 주소로 들어와도 같은 행사를 보여 준다(링크는 code 로 만든다). */
  aliases?: string[];
  name: string;
  nameKo: string;
  year: number;
  status: EventStatus;
  /** 이 날짜(한국 시간, YYYY-MM-DD)가 지나면 status 와 상관없이 구매가 꺼진다. 미정이면 비워 둔다. */
  salesEndDate?: string;
  tickets: EventTicket[];
  /* ---- 랜딩페이지 내용(있는 것만 보여 준다). 사실로 확인된 것만 적는다. ---- */
  /** 행사 표어 */
  tagline?: string;
  /** 일정·장소 표기 */
  dateText?: { ko: string; en: string };
  venue?: { ko: string; en: string };
  /** Short uppercase date and city for the floating menu bar, e.g. "JUNE 1-2, 2026" / "SEOUL". */
  dateShort?: string;
  city?: string;
  /** Background video of the first scene (mp4 URL or a path under public). Muted, looped. */
  heroVideo?: string;
  /** 행사 시작 시각(ISO, +09:00). 미래일 때만 남은 시간을 보여 준다. */
  startsAt?: string;
  /** 한눈에 보기: 큰 글자 값 + 작은 설명 */
  stats?: { value: string; label: { ko: string; en: string } }[];
  /** 「이런 경험을 합니다」 항목 */
  highlights?: { ko: string; en: string }[];
  /** 자주 묻는 질문 */
  faq?: { q: { ko: string; en: string }; a: { ko: string; en: string } }[];
  /** 연사 라인업. 날짜별 묶음. keynote 는 큰 카드로 보여 준다. */
  speakers?: EventSpeakerDay[];
  /** 연사가 아직 정해지지 않았다: Speakers 메뉴와 페이지는 두되 「준비 중」으로 보여 준다. */
  speakersPending?: boolean;
  /** Event Info 페이지: 구역(Arrival 등)마다 접었다 펴는 항목들. 답은 문단 배열. */
  info?: EventInfoSection[];
};

export type EventInfoSection = {
  id: string;
  /** 구역 제목. 첫 낱말은 굵게, 나머지는 가볍게 보여 준다. */
  title: { ko: string; en: string };
  items: { q: { ko: string; en: string }; a: { ko: string[]; en: string[] } }[];
};

export type EventSpeaker = {
  name: string;
  /** 역할 꼬리표(Keynote Speaker, Opening Speech, Member Success Story …) */
  role: string;
  /** 소속·직함(원문 그대로) */
  org: string;
  /** 강연 제목(정해지지 않았으면 비운다) */
  title?: string;
  keynote?: boolean;
  /** 사진 주소(없으면 글자 카드로 나온다) */
  photo?: string;
};
export type EventSpeakerDay = {
  day: { ko: string; en: string };
  theme: string;
  speakers: EventSpeaker[];
};

// nc26 은 2026-06-01~02 에 끝난 행사다(판매 마감 2026-05-28). 보관용으로만 싣는다.
// 가격 출처: nc26-bnikorea.com 티켓 페이지(국내 참가자 탭, 원화), 2026-11-20 확인.
// 다음 행사(nc27)는 일정·티켓·가격이 정해지면 status "on_sale" 로 추가한다.
export const EVENTS: EventInfo[] = [
  // ── 2027 내셔널 컨퍼런스(2027-06-09~10, 코엑스 마곡). 행사 내용의 출처는 대행사 1차 제안서
  //    「제안_BNI KOREA_2027 BNI KOREA National Conference_270609-10.pdf」(2026-12-04 제출, 2026-12-15 반영).
  //    제안 단계라 일정·프로그램은 바뀔 수 있다. 제안서에 없는 내용(연사 이름·환불 날짜 등)은 적지 않았다.
  //    티켓 종류와 원화 금액은 event.bnikorea.com 에 등록된 2026 판매가 그대로다(카페24 nc26 상품 5종).
  //    예외 둘(사용자 지시 2026-12-15): 부스는 2,000,000원 · 국외용 달러 금액은 원화 금액 ÷ 환율(1달러 = 1,325원,
  //    2026-12-15 조회, 1달러 단위 반올림). 국내용은 원화 MID, 국외용은 달러 MID 로 결제한다.
  //    아직 정해지지 않은 것(연사·환불 날짜·네트워킹 시간)은 「준비 중」으로 표시한다.
  {
    // 행사 주소: event.bnikorea.com/nc27. 예전 주소(/conference)로 들어와도 이 행사가 열린다.
    code: "nc27",
    aliases: ["conference"],
    name: "2027 BNI Korea National Conference",
    nameKo: "2027 BNI Korea National Conference",
    year: 2027,
    status: "on_sale",
    // 2027 BNI Global Theme (제안서 5쪽·8쪽)
    tagline: "AMPLIFY",
    dateText: { ko: "2027년 6월 9일(수) – 10일(목)", en: "June 9 (Wed) – June 10 (Thu), 2027" },
    venue: { ko: "코엑스 마곡 4F 르웨스트 홀", en: "COEX Magok, 4F Lewest Hall" },
    dateShort: "JUNE 9–10, 2027",
    city: "SEOUL",
    // Stock background video carried over from the nc26 draft (Mixkit, night road light trails).
    // Linked from the original address for now; host our own copy before going live.
    heroVideo: "https://assets.mixkit.co/videos/47649/47649-720.mp4",
    // Day 1 booth opening, 09:00 on June 9 (source: proposal p.12 program table).
    startsAt: "2027-06-09T09:00:00+09:00",
    // 숫자 출처: 제안서 12쪽(이틀·시상식 6회), 15쪽(Hall A 극장식 956석), 17쪽(전시 부스 80개).
    stats: [
      { value: "2", label: { ko: "DAYS", en: "DAYS" } },
      { value: "80", label: { ko: "BOOTHS", en: "BOOTHS" } },
      { value: "956", label: { ko: "SEATS", en: "SEATS" } },
      { value: "6", label: { ko: "AWARD CEREMONIES", en: "AWARD CEREMONIES" } },
    ],
    // 제안서 6쪽 「Experience」 네 가지.
    highlights: [
      {
        ko: "멤버가 들려주는 성장 이야기 — 첫 리퍼럴이 실제 협업이 되기까지, 그 과정을 함께한 멤버들의 이야기",
        en: "Growth stories told by members — how a first referral turned into real collaboration",
      },
      {
        ko: "멤버들이 직접 준비한 부스 투어 — 제품과 서비스를 직접 경험하며 동료의 전문성과 협업 가능성을 발견하는 시간",
        en: "A booth tour prepared by members — experience products and services first-hand and discover who you can work with",
      },
      {
        ko: "챕터를 넘어 만나는 비즈니스 파트너 — 서로가 찾는 고객과 파트너를 알아가며 다음 소개의 계기를 만드는 교류",
        en: "Business partners beyond your chapter — learn who each other is looking for and set up the next referral",
      },
      {
        ko: "서로의 성장을 축하하는 밤 — 함께 이룬 성과를 돌아보고 힘이 되어 준 동료에게 감사를 전하는 밤",
        en: "A night to celebrate each other's growth — look back on shared results and thank the people who helped",
      },
    ],
    faq: [
      {
        q: { ko: "2027년 주제 AMPLIFY는 어떤 뜻인가요?", en: "What does the 2027 theme AMPLIFY mean?" },
        a: {
          ko: "AMPLIFY는 2027 BNI 글로벌 테마로, 「작은 실천이 만드는 더 큰 영향력」을 뜻합니다. 한 번의 초대, 한 건의 리퍼럴이 더 단단한 연결과 더 큰 성장으로 이어집니다 — The Power of One More.",
          en: "AMPLIFY is the 2027 BNI Global Theme: small actions creating greater influence. One more invitation, one more referral leads to stronger connections and bigger growth — The Power of One More.",
        },
      },
      {
        q: { ko: "언제, 어디에서 열리나요?", en: "When and where is it held?" },
        a: {
          ko: "2027년 6월 9일(수) – 10일(목), 코엑스 마곡 4F 르웨스트 홀(서울특별시 강서구 마곡중앙로 143)에서 열립니다. Day 1은 전시와 브레이크아웃 세션, Day 2는 멤버스 데이입니다.",
          en: "June 9 (Wed) – June 10 (Thu), 2027 at COEX Magok, 4F Lewest Hall (143 Magokjungang-ro, Gangseo-gu, Seoul). Day 1 is Exhibition & Breakout Session, Day 2 is Members Day.",
        },
      },
      {
        q: { ko: "어떤 결제수단을 쓸 수 있나요?", en: "Which payment methods are accepted?" },
        a: {
          ko: "국내 참가자는 신용/체크카드, 간편결제, 계좌이체, 가상계좌로 원화(KRW) 결제를 합니다.",
          en: "International participants pay by card (Visa, Mastercard, JCB, AMEX). Prices are shown and charged in USD.",
        },
      },
      {
        q: { ko: "해외에서 참가합니다. 어떻게 결제하나요?", en: "I live in Korea. Can I pay in KRW?" },
        a: {
          ko: "위 티켓 영역에서 「International」 탭을 선택하면 해외 발급 카드로 달러(USD) 결제를 할 수 있습니다.",
          en: "Yes. Choose the 「국내 참가자」 tab in the ticket section to pay in KRW with Korean payment methods.",
        },
      },
    ],
    // Event Info: 제안서 11·12쪽(개요·프로그램), 14~24쪽(장소), 27쪽(등록), 29~31쪽(점심·시상·럭키드로우), 43쪽(부스). 영문은 번역.
    // 세금계산서·환불 접수 기준·문의처는 기존 사이트 안내를 그대로 뒀다(제안서에는 없는 운영 안내).
    info: [
      {
        id: "arrival",
        title: { ko: "Arrival 오시는 길", en: "Arrival" },
        items: [
          {
            q: { ko: "일정", en: "Dates" },
            a: {
              ko: ["2027년 6월 9일(수) – 10일(목), 이틀간 진행합니다.", "DAY 1 · 6월 9일 (수) — Exhibition & Breakout Session", "DAY 2 · 6월 10일 (목) — Members Day"],
              en: ["June 9 (Wed) – June 10 (Thu), 2027.", "DAY 1 · June 9 (Wed) — Exhibition & Breakout Session", "DAY 2 · June 10 (Thu) — Members Day"],
            },
          },
          {
            q: { ko: "장소와 주소", en: "Venue address" },
            a: {
              ko: ["코엑스 마곡 4F 르웨스트 홀 (COEX Magok, Lewest Hall)", "서울특별시 강서구 마곡중앙로 143 코엑스 마곡 4층"],
              en: ["COEX Magok, 4F Lewest Hall", "4F COEX Magok, 143 Magokjungang-ro, Gangseo-gu, Seoul"],
            },
          },
          {
            q: { ko: "등록과 입장", en: "Registration & entry" },
            a: {
              ko: [
                "등록데스크는 4F 포이어(로비)에 있습니다.",
                "DAY 2 등록 및 모닝 네트워킹: 08:00 – 09:00",
                "사전 등록하신 분께 문자·메일·카카오톡으로 QR 코드를 보내 드립니다. 현장에서 QR 코드를 보여 주시면 명찰을 받으실 수 있습니다.",
                "키오스크와 유인 등록대를 함께 운영합니다.",
              ],
              en: [
                "The registration desk is in the 4F foyer.",
                "Day 2 registration & morning networking: 08:00 – 09:00",
                "Pre-registered participants receive a QR code by text message, email or KakaoTalk. Show it on site to receive your name badge.",
                "Self-service kiosks and staffed desks are both available.",
              ],
            },
          },
        ],
      },
      {
        id: "program",
        title: { ko: "Program 프로그램", en: "Program" },
        items: [
          {
            q: { ko: "DAY 1 · 6월 9일 (수) — Exhibition & Breakout Session", en: "DAY 1 · June 9 (Wed) — Exhibition & Breakout Session" },
            a: {
              ko: [
                "09:00 – 17:00 부스 운영 (Lewest Hall B-C)",
                "14:00 – CEO와의 간담회 1 · 신입멤버와 멘토 (401호)",
                "17:00 – CEO와의 간담회 2 · G&G, DnA (401호)",
                "트레이닝팀 세션 · 커리큘럼 구성 예정 (402~404호)",
              ],
              en: [
                "09:00 – 17:00 Exhibition booths (Lewest Hall B-C)",
                "14:00 – Meeting with the CEO 1 · new members and mentors (Room 401)",
                "17:00 – Meeting with the CEO 2 · G&G, DnA (Room 401)",
                "Training team sessions · curriculum to be announced (Rooms 402–404)",
              ],
            },
          },
          {
            q: { ko: "DAY 2 · 6월 10일 (목) 오전 — Members Day", en: "DAY 2 · June 10 (Thu) morning — Members Day" },
            a: {
              ko: [
                "08:00 – 09:00 등록 및 모닝 네트워킹",
                "09:00 – 09:30 깃발 세레모니",
                "09:30 – 10:00 ND 오프닝 스피치",
                "10:00 – 10:15 시상식 1",
                "10:15 – 11:15 CEO 키노트 스피치",
                "11:15 – 11:45 휴식 및 부스투어",
                "11:45 – 12:15 사례발표 1-A",
                "12:15 – 12:30 시상식 2",
                "12:30 – 13:30 점심",
              ],
              en: [
                "08:00 – 09:00 Registration & morning networking",
                "09:00 – 09:30 Flag ceremony",
                "09:30 – 10:00 ND opening speech",
                "10:00 – 10:15 Awards 1",
                "10:15 – 11:15 CEO keynote speech",
                "11:15 – 11:45 Break & booth tour",
                "11:45 – 12:15 Member case presentations 1-A",
                "12:15 – 12:30 Awards 2",
                "12:30 – 13:30 Lunch",
              ],
            },
          },
          {
            q: { ko: "DAY 2 · 6월 10일 (목) 오후 — Members Day", en: "DAY 2 · June 10 (Thu) afternoon — Members Day" },
            a: {
              ko: [
                "13:30 – 14:00 레드자켓 세레모니",
                "14:10 – 14:40 사례발표 1-B",
                "14:40 – 14:55 시상식 3",
                "14:55 – 15:10 사례발표 2-A (해외)",
                "15:10 – 15:25 시상식 4",
                "15:35 – 15:50 사례발표 2-B (해외)",
                "15:50 – 16:05 시상식 5",
                "16:15 – 16:55 시상식 6 (메인 시상)",
                "16:55 – 17:30 럭키드로우",
                "17:30 – 18:00 폐회 및 단체촬영",
              ],
              en: [
                "13:30 – 14:00 Red Jacket ceremony",
                "14:10 – 14:40 Member case presentations 1-B",
                "14:40 – 14:55 Awards 3",
                "14:55 – 15:10 Case presentation 2-A (international)",
                "15:10 – 15:25 Awards 4",
                "15:35 – 15:50 Case presentation 2-B (international)",
                "15:50 – 16:05 Awards 5",
                "16:15 – 16:55 Awards 6 (main awards)",
                "16:55 – 17:30 Lucky draw",
                "17:30 – 18:00 Closing & group photo",
              ],
            },
          },
        ],
      },
      {
        id: "venue",
        title: { ko: "At the venue 현장 안내", en: "At the venue" },
        items: [
          {
            q: { ko: "행사장 구성", en: "Venue layout" },
            a: {
              ko: [
                "Lewest Hall A — 컨퍼런스 (극장식 956석, 대형 LED 스크린)",
                "Lewest Hall B-C — 전시 부스와 네트워킹 공간",
                "4F 포이어 — 등록데스크 · 포토존 · 체험 이벤트",
                "401~404호 — 간담회와 브레이크아웃 세션",
              ],
              en: [
                "Lewest Hall A — conference (956 theater-style seats, large LED screen)",
                "Lewest Hall B-C — exhibition booths and networking area",
                "4F foyer — registration desk, photo zone, attendee event",
                "Rooms 401–404 — CEO meetings and breakout sessions",
              ],
            },
          },
          {
            q: { ko: "전시 부스", en: "Exhibition booths" },
            a: {
              ko: [
                "Lewest Hall B-C에 부스 80개와 네트워킹용 라운드 테이블 8개가 놓입니다.",
                "부스 크기 2m × 2m × 2.5m",
                "부스마다 인포테이블 1개, 2구 콘센트, 접이식 의자 2개가 제공됩니다.",
                "DAY 1 부스 운영 09:00 – 17:00, DAY 2에는 11:15 – 11:45 부스투어 시간이 있습니다.",
                "무선 인터넷은 코엑스 마곡에서 이용 쿠폰을 구입해 씁니다 (4시간 8,000원 · 1일 15,000원 · 2일 25,000원).",
              ],
              en: [
                "80 booths and 8 round networking tables are set up in Lewest Hall B-C.",
                "Booth size: 2m × 2m × 2.5m",
                "Each booth comes with 1 info table, a 2-socket power outlet and 2 folding chairs.",
                "Day 1 booth hours: 09:00 – 17:00. Day 2 has a booth tour at 11:15 – 11:45.",
                "Wi-Fi is available with a COEX Magok coupon (4 hours KRW 8,000 · 1 day KRW 15,000 · 2 days KRW 25,000).",
              ],
            },
          },
          {
            q: { ko: "점심", en: "Lunch" },
            a: {
              ko: ["DAY 2 12:30 – 13:30", "도시락 메뉴: Korean · Western · Japanese Lunch Box 중 1종", "도시락을 받아 회의실에서 네트워킹하며 식사합니다. 식사 후 도시락은 지정 반납처에 반납해 주세요.", "회의실에는 외부 음식을 들일 수 없습니다."],
              en: ["Day 2, 12:30 – 13:30", "Lunch box menu: one of Korean, Western or Japanese", "Pick up a lunch box and eat in the meeting rooms while networking. Please return the box to the designated return point afterwards.", "Outside food is not allowed in the meeting rooms."],
            },
          },
          {
            q: { ko: "포토존과 체험 이벤트", en: "Photo zone & attendee event" },
            a: {
              ko: [
                "Infinity Influence 포토존 — 인피니티 미러 속 끝없이 반사되는 빛으로 한 사람의 실천이 더 큰 영향력이 되는 순간을 담습니다.",
                "Promote Your Business! — 터치 키오스크에 업체명·업종·한 줄 홍보 문구를 쓰면 포이어의 대형 LED 화면에 실시간으로 올라갑니다. 다른 멤버의 메시지를 둘러보고 협업하고 싶은 업체와 만나 보세요.",
              ],
              en: [
                "Infinity Influence photo zone — endless reflections of light in an infinity mirror capture the moment one person's action becomes a greater influence.",
                "Promote Your Business! — write your company name, industry and a one-line pitch at a touch kiosk and it appears live on the large LED wall in the foyer. Browse other members' messages and meet the businesses you want to work with.",
              ],
            },
          },
          {
            q: { ko: "럭키드로우", en: "Lucky draw" },
            a: {
              ko: [
                "DAY 2 16:55 – 17:30, 명찰 아래쪽 응모권으로 추첨합니다. 당첨자가 「27BNIKOREA」 중 한 글자를 고르면 그 뒤에 숨은 경품이 공개됩니다.",
                "경품: 1년 멤버십 비(143만원 상당) 3명 · 2년 멤버십 비(286만원 상당) 1명 · 2027 글로벌 컨벤션 참가 티켓(얼리버드 799달러 상당) 1명 · 2027 TOP 프리패스 1명 · CLC 1회 참가권 3명 · BMC 사업 홍보권 1명",
              ],
              en: [
                "Day 2, 16:55 – 17:30. The draw uses the entry ticket at the bottom of your name badge. Winners pick one letter of 「27BNIKOREA」 to reveal the prize behind it.",
                "Prizes: 1-year membership fee (worth KRW 1.43M) × 3 · 2-year membership fee (worth KRW 2.86M) × 1 · 2027 Global Convention ticket (early bird, worth USD 799) × 1 · 2027 TOP free pass × 1 · CLC one-time pass × 3 · BMC business promotion slot × 1",
              ],
            },
          },
        ],
      },
      {
        id: "tickets-refund",
        title: { ko: "Tickets 티켓과 환불", en: "Tickets & refunds" },
        items: [
          {
            q: { ko: "세금계산서 발행이 가능한가요?", en: "Can I get a tax invoice?" },
            a: {
              ko: ["네, 가상계좌 입금을 선택하신 뒤 '현금영수증' 발행을 선택하시고 사업자 등록 정보를 입력하시면 전자세금계산서가 발행됩니다."],
              en: ["Yes. Choose virtual account payment, select the cash receipt option, and enter your business registration details. An electronic tax invoice will be issued."],
            },
          },
          {
            q: { ko: "티켓·부스 환불 규정", en: "Ticket & booth refund policy" },
            a: {
              ko: ["준비 중입니다. 확정되는 대로 이 페이지에서 안내드리겠습니다."],
              en: ["Coming soon. The policy will be posted on this page once it is confirmed."],
            },
          },
          {
            q: { ko: "환불 접수 기준", en: "How refunds are processed" },
            a: {
              ko: ["환불 기준일은 취소 요청이 정상 접수된 일자를 기준으로 합니다.", "취소 및 환불 접수는 업무일 기준 오전 9시부터 오후 6시까지 가능하며, 내셔널 오피스를 통해 접수해 주시기 바랍니다.", "업무시간 외, 주말 및 공휴일 접수 건은 다음 업무일 오전 9시 접수 건으로 처리됩니다.", "결제 수단에 따라 승인 취소 및 실제 환불 완료 시점은 다소 차이가 있을 수 있습니다."],
              en: ["The refund rate is based on the date your cancellation request is properly received.", "Requests are accepted on business days from 9:00 to 18:00 through the National Office.", "Requests received outside business hours, on weekends or on public holidays are treated as received at 9:00 on the next business day.", "The time until the refund is completed may vary by payment method."],
            },
          },
        ],
      },
      {
        // 제안서 34쪽 「협찬사 혜택」 그대로.
        id: "sponsors",
        title: { ko: "Sponsors 협찬사 혜택", en: "Sponsors" },
        items: [
          {
            q: { ko: "협찬사 등급", en: "Sponsor grades" },
            a: {
              ko: ["협찬은 현금 기준입니다 (Cash Only).", "S Grade — 2천만원 이상", "A Grade — 1천만원 이상"],
              en: ["Sponsorship is cash only.", "S Grade — KRW 20 million or more", "A Grade — KRW 10 million or more"],
            },
          },
          {
            q: { ko: "S Grade 혜택", en: "S Grade benefits" },
            a: {
              ko: [
                "01 · A홀 LED 스크린 / 좌우 측면 현수막 (3m × 3.4m) / 행사 중 멘트",
                "02 · 4F 포이어 LED 스크린 송출 (15~30초 이내 영상·사진)",
                "03 · 4F 포이어 부스 1개 제공 (2m × 2m)",
              ],
              en: [
                "01 · Hall A LED screen / side banners on both sides (3m × 3.4m) / on-stage mention",
                "02 · Playback on the 4F foyer LED screen (video or photo, 15–30 seconds)",
                "03 · One booth in the 4F foyer (2m × 2m)",
              ],
            },
          },
          {
            q: { ko: "A Grade 혜택", en: "A Grade benefits" },
            a: {
              ko: ["01 · A홀 LED 스크린 / 좌우 측면 현수막 (3m × 3.4m) / 행사 중 멘트", "02 · 4F 포이어 부스 1개 제공 (2m × 2m)"],
              en: ["01 · Hall A LED screen / side banners on both sides (3m × 3.4m) / on-stage mention", "02 · One booth in the 4F foyer (2m × 2m)"],
            },
          },
        ],
      },
      {
        id: "contact",
        title: { ko: "Contact 문의와 도움", en: "Contact & help" },
        items: [
          {
            q: { ko: "문의처", en: "Contact" },
            a: {
              ko: ["이메일: admin@bni-korea.com", "전화: 02-6261-8838", "내셔널 오피스 업무시간: 업무일 오전 9시 – 오후 6시"],
              en: ["Email: admin@bni-korea.com", "Phone: +82-2-6261-8838", "National Office hours: business days, 9:00 – 18:00 (KST)"],
            },
          },
          {
            q: { ko: "결제 수단", en: "Payment methods" },
            a: {
              ko: ["국내 참가자: 신용/체크카드, 간편결제, 계좌이체, 가상계좌 (원화 결제)", "해외 참가자: 티켓 영역의 「International」 탭에서 해외 발급 카드로 결제 (달러 결제)"],
              en: ["International participants: Visa, Mastercard, JCB, AMEX. Prices are shown and charged in USD.", "Participants in Korea: choose the 「국내 참가자」 tab to pay in KRW with Korean payment methods."],
            },
          },
        ],
      },
    ],
    // Speaker lineup is not decided yet (the proposal has no names). The Speakers page shows a
    // "coming soon" state; the session timetable is on the Event Info page.
    speakersPending: true,
    tickets: [
      // 국내용 — 원화(KRW). 카페24 한국어몰 2026 판매가(부스만 2,000,000원).
      {
        id: "ed-kr", tier: "ED", features: [{ ko: "DAY 1 · 6월 9일 전시 · 브레이크아웃 세션", en: "Day 1 · June 9: Exhibition & Breakout Session" }, { ko: "DAY 2 · 6월 10일 Members Day (점심 포함)", en: "Day 2 · June 10: Members Day (lunch included)" }], sku: "P0000BDJ", audience: "domestic", currency: "KRW", price: 385000, maxQuantity: 10,
        name: "2027 BNI Korea National Conference_for ED", nameKo: "2027 BNI Korea National Conference_for ED",
        image: "/event/nc26/main-ko.png",
      },
      {
        id: "director-member-kr", tier: "DIRECTOR & MEMBER", features: [{ ko: "DAY 1 · 6월 9일 전시 · 브레이크아웃 세션", en: "Day 1 · June 9: Exhibition & Breakout Session" }, { ko: "DAY 2 · 6월 10일 Members Day (점심 포함)", en: "Day 2 · June 10: Members Day (lunch included)" }], sku: "P0000BDK", audience: "domestic", currency: "KRW", price: 385000, maxQuantity: 10,
        name: "2027 BNI Korea National Conference_for Director & Member", nameKo: "2027 BNI Korea National Conference_for Director & Member",
        image: "/event/nc26/main-ko.png",
      },
      {
        id: "booth-kr", tier: "EXHIBITION BOOTH", features: [{ ko: "부스 크기 2m × 2m × 2.5m", en: "Booth size 2m × 2m × 2.5m" }, { ko: "Lewest Hall B-C · DAY 1 09:00–17:00", en: "Lewest Hall B-C · Day 1, 09:00–17:00" }], sku: "P0000BEA", audience: "domestic", currency: "KRW", price: 2000000, maxQuantity: 2,
        name: "Exhibition Booth : BNI KOREA National Conference 2027", nameKo: "Exhibition Booth : BNI KOREA National Conference 2027",
        image: "/event/nc26/main-ko.png",
      },
      {
        id: "visitor-kr", tier: "VISITOR", features: [{ ko: "DAY 1 · 6월 9일 전시 · 브레이크아웃 세션", en: "Day 1 · June 9: Exhibition & Breakout Session" }], sku: "P0000BFF", audience: "domestic", currency: "KRW", price: 250000, maxQuantity: 10,
        name: "Visitor Pass : BNI KOREA National Conference 2027", nameKo: "Visitor Pass : BNI KOREA National Conference 2027",
        image: "/event/nc26/main-ko.png",
      },
      {
        id: "visitor-networking-kr", tier: "VISITOR + NETWORKING", features: [{ ko: "DAY 1 · 6월 9일 전시 · 브레이크아웃 세션", en: "Day 1 · June 9: Exhibition & Breakout Session" }, { ko: "네트워킹 (준비 중)", en: "Networking (coming soon)" }], sku: "P0000BFG", audience: "domestic", currency: "KRW", price: 450000, maxQuantity: 10,
        name: "Visitor + Networking Pass : BNI KOREA National Conference 2027", nameKo: "Visitor + Networking Pass : BNI KOREA National Conference 2027",
        image: "/event/nc26/main-ko.png",
      },
      // 국외용 — 달러(USD). 위 원화 금액 ÷ 1,325원(2026-12-15 환율), 1달러 단위 반올림.
      {
        id: "ed-intl", tier: "ED", features: [{ ko: "DAY 1 · 6월 9일 전시 · 브레이크아웃 세션", en: "Day 1 · June 9: Exhibition & Breakout Session" }, { ko: "DAY 2 · 6월 10일 Members Day (점심 포함)", en: "Day 2 · June 10: Members Day (lunch included)" }], sku: "P0000BDJ", audience: "international", currency: "USD", price: 291, maxQuantity: 10,
        name: "2027 BNI Korea National Conference_for ED", nameKo: "2027 BNI Korea National Conference_for ED",
        image: "/event/nc26/main-ed.png", detailImages: ["/event/nc26/detail-conference.jpg"],
      },
      {
        id: "director-member-intl", tier: "DIRECTOR & MEMBER", features: [{ ko: "DAY 1 · 6월 9일 전시 · 브레이크아웃 세션", en: "Day 1 · June 9: Exhibition & Breakout Session" }, { ko: "DAY 2 · 6월 10일 Members Day (점심 포함)", en: "Day 2 · June 10: Members Day (lunch included)" }], sku: "P0000BDK", audience: "international", currency: "USD", price: 291, maxQuantity: 10,
        name: "2027 BNI Korea National Conference_for Director & Member", nameKo: "2027 BNI Korea National Conference_for Director & Member",
        image: "/event/nc26/main-director-member.png", detailImages: ["/event/nc26/detail-conference.jpg"],
      },
      {
        id: "booth-intl", tier: "EXHIBITION BOOTH", features: [{ ko: "부스 크기 2m × 2m × 2.5m", en: "Booth size 2m × 2m × 2.5m" }, { ko: "Lewest Hall B-C · DAY 1 09:00–17:00", en: "Lewest Hall B-C · Day 1, 09:00–17:00" }], sku: "P0000BEA", audience: "international", currency: "USD", price: 1509, maxQuantity: 2,
        name: "Exhibition Booth : BNI KOREA National Conference 2027", nameKo: "Exhibition Booth : BNI KOREA National Conference 2027",
        image: "/event/nc26/main-booth.png",
        detailImages: ["/event/nc26/detail-booth-1.jpg", "/event/nc26/detail-booth-2.jpg", "/event/nc26/detail-booth-3.jpg"],
      },
      {
        id: "visitor-intl", tier: "VISITOR", features: [{ ko: "DAY 1 · 6월 9일 전시 · 브레이크아웃 세션", en: "Day 1 · June 9: Exhibition & Breakout Session" }], sku: "P0000BFF", audience: "international", currency: "USD", price: 189, maxQuantity: 10,
        name: "Visitor Pass : BNI KOREA National Conference 2027", nameKo: "Visitor Pass : BNI KOREA National Conference 2027",
        image: "/event/nc26/main-visitor.png", detailImages: ["/event/nc26/detail-visitor.jpg"],
      },
      {
        id: "visitor-networking-intl", tier: "VISITOR + NETWORKING", features: [{ ko: "DAY 1 · 6월 9일 전시 · 브레이크아웃 세션", en: "Day 1 · June 9: Exhibition & Breakout Session" }, { ko: "네트워킹 (준비 중)", en: "Networking (coming soon)" }], sku: "P0000BFG", audience: "international", currency: "USD", price: 340, maxQuantity: 10,
        name: "Visitor + Networking Pass : BNI KOREA National Conference 2027", nameKo: "Visitor + Networking Pass : BNI KOREA National Conference 2027",
        image: "/event/nc26/main-visitor-networking.png", detailImages: ["/event/nc26/detail-visitor-networking.jpg"],
      },
    ],
  },
  {
    code: "nc26",
    name: "BNI Korea National Conference 2026 — Accelerate",
    nameKo: "제11회 BNI 코리아 내셔널 컨퍼런스 (2026.6.1–2, 스위스그랜드호텔 서울)",
    year: 2026,
    status: "ended",
    salesEndDate: "2026-05-28",
    tickets: [
      { id: "ed", name: "Executive Director Pass", nameKo: "컨퍼런스 + 네트워킹 파티", price: 660000, maxQuantity: 10 },
      { id: "director", name: "Director Pass", nameKo: "컨퍼런스 + 네트워킹 파티", price: 495000, maxQuantity: 10 },
      { id: "member", name: "BNI K. Member Pass", nameKo: "컨퍼런스", price: 418000, maxQuantity: 10 },
      { id: "visitor", name: "Visitor Pass", nameKo: "Day 1 (점심 포함)", price: 209000, maxQuantity: 10 },
      { id: "party", name: "Networking Party Pass", nameKo: "네트워킹 파티", price: 88000, maxQuantity: 10 },
      { id: "booth", name: "Exhibition Booth", nameKo: "부스 전시 (2m × 2m × 2.5m)", price: 2200000, maxQuantity: 2 },
    ],
  },
];

export function getEvent(code: string): EventInfo | undefined {
  return EVENTS.find((e) => e.code === code) ?? EVENTS.find((e) => e.aliases?.includes(code));
}

export function getTicket(code: string, ticketId: string): EventTicket | undefined {
  return getEvent(code)?.tickets.find((t) => t.id === ticketId);
}

/** 지금 구매를 받을 수 있는가. 종료일이 지나면 자동으로 꺼진다. */
export function isOnSale(event: EventInfo, now: Date = new Date()): boolean {
  if (event.status !== "on_sale") return false;
  if (!event.salesEndDate) return true;
  // 한국 시간 기준 종료일의 마지막 순간까지 판매
  const end = new Date(`${event.salesEndDate}T23:59:59+09:00`);
  return now.getTime() <= end.getTime();
}

export const EVENT_STATUS_LABEL: Record<EventStatus, { ko: string; en: string }> = {
  upcoming: { ko: "예정", en: "Coming soon" },
  on_sale: { ko: "판매 중", en: "On sale" },
  sold_out: { ko: "판매 마감", en: "Sales closed" },
  ended: { ko: "종료된 행사", en: "Past event" },
};

/* ---------- 주소 ---------- */
// event.bnikorea.com 으로 들어오면 주소에서 "/event" 를 뗀다(next.config.ts 의 host 규칙).
// 그 밖의 주소(로컬 등)에서는 "/event" 를 붙인다.
export const EVENT_HOST = "event.bnikorea.com";

export function eventBaseFromHost(host: string | null | undefined): string {
  return (host ?? "").toLowerCase().startsWith("event.") ? "" : "/event";
}

export function eventPath(base: string, path = ""): string {
  return `${base}${path}` || "/";
}
