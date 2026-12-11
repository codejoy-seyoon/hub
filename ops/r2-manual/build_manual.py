from pathlib import Path
from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor, white
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import Paragraph
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.utils import ImageReader
import json

BASE = Path(__file__).parent
OUT = BASE / 'runtime'
OUT.mkdir(exist_ok=True)
pdfmetrics.registerFont(TTFont('K', 'C:/Windows/Fonts/malgun.ttf'))
pdfmetrics.registerFont(TTFont('KB', 'C:/Windows/Fonts/malgunbd.ttf'))
W,H = 595.276,841.89
RED='#CF1636'; INK='#17212B'; GRAY='#536170'; LIGHT='#F4F6F8'; BLUE='#246BDD'
path=OUT/'BNI_ONE_Cloudflare_R2_활성화_매뉴얼_완료화면추가_2026-12-11.pdf'
c=canvas.Canvas(str(path),pagesize=(W,H))
c.setTitle('BNI ONE Cloudflare R2 활성화 매뉴얼')
c.setAuthor('BNI Korea')
page=0

def rect(x,y,w,h,fill=white,stroke=None,r=0):
    c.setFillColor(HexColor(fill) if isinstance(fill,str) else fill)
    c.setStrokeColor(HexColor(stroke or fill) if isinstance(stroke or fill,str) else (stroke or fill))
    if r: c.roundRect(x,H-y-h,w,h,r,fill=1,stroke=int(bool(stroke)))
    else: c.rect(x,H-y-h,w,h,fill=1,stroke=int(bool(stroke)))

def text(s,x,y,size=11,bold=False,color=INK):
    c.setFillColor(HexColor(color)); c.setFont('KB' if bold else 'K',size)
    c.drawString(x,H-y-size,s)

def para(s,x,y,w=499,size=11,color=INK,bold=False):
    p=Paragraph(s,ParagraphStyle('body',fontName='KB' if bold else 'K',fontSize=size,leading=size*1.65,textColor=HexColor(color),wordWrap='CJK'))
    _,h=p.wrap(w,1000); p.drawOn(c,x,H-y-h); return y+h

def num(n,x,y):
    c.setFillColor(HexColor(RED)); c.circle(x,H-y,10,fill=1,stroke=0)
    c.setFillColor(white); c.setFont('KB',9); c.drawCentredString(x,H-y-3,str(n))

def step(n,s,y):
    num(n,59,y+10); return para(s,79,y,468,11)+12

def banner(s,y,kind='note'):
    rect(48,y,499,52,'#FFF1F3' if kind=='warn' else LIGHT,r=8)
    para(s,62,y+10,471,10,color=INK)

def begin(kicker,title,desc):
    global page
    page+=1
    text('BNI ONE  /  운영 안내',48,30,9,True,GRAY)
    text('2026.12.11  ·  활성화 완료 화면 추가',350,30,8,False,GRAY)
    rect(48,60,26,3,RED)
    text(kicker,48,79,10,True,RED)
    title_size=min(24,499/max(pdfmetrics.stringWidth(title,'KB',1),1))
    text(title,48,101,title_size,True)
    para(desc,48,145,499,11,color=GRAY)

def end():
    rect(48,795,499,.5,'#DBE1E7')
    text('실제 화면 캡처와 설명용 안내도를 구분해 사용하세요.',48,806,8,False,GRAY)
    text(f'{page:02d} / 09',505,806,8,True,GRAY)
    c.showPage()

def panel(y,h,title='화면 안내도 · 실제 캡처 아님'):
    rect(48,y,499,h,white,'#D7DEE6',10)
    rect(49,y+1,497,29,LIGHT,r=8)
    text(title,62,y+8,9,True,GRAY)

def field(label,x,y,w=216,placeholder=''):
    text(label,x,y,9,True,GRAY)
    rect(x,y+19,w,32,white,'#CBD3DB',4)
    if placeholder:text(placeholder,x+10,y+28,9,False,'#84909C')

def button(label,x,y,w=190,h=33):
    rect(x,y,w,h,BLUE,r=5)
    c.setFillColor(white); c.setFont('KB',10); c.drawCentredString(x+w/2,H-y-h/2-3,label)

begin('시작 전에','R2는 통계 파일의 온라인 창고입니다','이 문서는 Cloudflare에서 R2 사용을 시작하는 과정을 설명합니다. 오늘 할 일은 결제수단을 확인하고 R2 활성화를 완료하는 데까지입니다.')
text('BNI ONE에서는 이렇게 사용합니다',48,211,14,True)
boxes=[('집계 프로그램','Connect에서 숫자 확인'),('R2 저장소','확인된 통계 파일 보관'),('Worker','대문과 HUB에 숫자 제공')]
for i,(a,b) in enumerate(boxes):
    x=48+i*171; rect(x,246,157,94,LIGHT,r=9); text(a,x+13,261,13,True); para(b,x+13,289,132,9)
    if i<2:text('→',x+158,277,12,True,RED)
para('창고 안의 보관함을 <b>버킷</b>이라고 합니다. 준비 중인 통계 보관함 이름은 <b>bni-statistics</b>입니다. 외부에서는 필요한 통계만 Worker를 통해 읽도록 구성합니다.',48,368)
banner('R2 활성화는 “이 계정에서 창고를 쓸 수 있도록 신청”하는 단계입니다.<br/>사이트 디자인 변경이나 자동 집계 실행은 그다음 개발 작업입니다.',449)
text('준비할 것',48,531,14,True)
y=562
for i,s in enumerate(['BNI 업무용 Cloudflare 로그인 계정','등록할 결제수단과 정확한 청구정보','문자 또는 이메일 인증을 확인할 수 있는 기기'],1): y=step(i,s,y)
para('카드번호·보안코드·인증번호는 Cloudflare의 입력창에 직접 넣으세요. 매뉴얼이나 작업노트에 기록할 필요가 없습니다.',48,685,499,10,color=GRAY)
para('현재 상태: 2026.12.11 R2 활성화와 통계 서버 배포를 완료했습니다. 실제 캡처는 로그인·완료 화면이며 오류 사례는 사용자 제공 화면입니다. 나머지는 명시된 설명용 안내도입니다.',48,735,499,9,color=GRAY)
end()

begin('01  접속과 메뉴','Cloudflare에서 R2 메뉴를 엽니다','이미 R2 결제 화면을 보고 있다면 5쪽부터 따라 하세요. 처음부터 시작할 때는 아래 순서대로 이동합니다.')
panel(205,290)
rect(49,235,163,259,LIGHT)
text('Cloudflare',64,250,15,True)
text('업무용 계정 확인',64,287,10,True)
text('빌드',64,327,9,False,GRAY)
text('스토리지 및 데이터베이스',64,354,10,True)
rect(58,383,146,34,'#E6EFFF',BLUE,4)
text('R2 객체 스토리지',69,394,10,True,BLUE)
num(1,229,297); text('BNI 업무용 계정인지 확인',249,290,11,True)
num(2,229,365); para('왼쪽 메뉴에서<br/>스토리지 및 데이터베이스',249,351,277,11)
num(3,229,409); para('R2 객체 스토리지 → 개요',249,401,277,11,True if False else INK)
y=519
y=step(1,'브라우저 주소창에 <b>dash.cloudflare.com</b>을 입력하고 로그인합니다.',y)
y=step(2,'업무용 계정을 선택합니다. 여러 계정이 보이면 계정 전환 메뉴에서 확인합니다.',y)
y=step(3,'<b>스토리지 및 데이터베이스 → R2 객체 스토리지 → 개요</b>를 엽니다.',y)
banner('영문 메뉴에서는 Storage & databases → R2 → Overview입니다.<br/>도메인 DNS 설정 화면으로 들어갈 필요는 없습니다.',704)
end()

begin('02  로그인 화면이 보일 때','기존 계정으로 로그인합니다','아래는 이번에 직접 캡처한 로그인 화면입니다. 이미 로그인되어 있으면 이 단계를 건너뜁니다.')
img=OUT/'captures/00-login.jpg'
if img.exists():
    # Clip the original screenshot to the form; preserve its pixels and proportions.
    from PIL import Image
    im=Image.open(img); iw,ih=im.size
    x0,y0,x1,y1=620,95,1100,605
    target=(89,204,417,443)
    tx,ty,tw,th=target; scale=min(tw/(x1-x0),th/(y1-y0))
    c.saveState(); pp=c.beginPath(); pp.rect(tx,H-ty-th,tw,th);c.clipPath(pp,stroke=0,fill=0)
    c.drawImage(ImageReader(im),tx-x0*scale,H-ty-ih*scale+y0*scale,width=iw*scale,height=ih*scale)
    c.restoreState()
    rect(89,204,417,443,white) if False else None
text('실제 화면 캡처 · 2026.12.11 · 입력정보 없음',89,652,8,False,GRAY)
step(1,'<b>Email</b>과 <b>Password</b>에 기존 계정 정보를 넣고 <b>Sign in</b>을 누릅니다.',682)
para('추가 인증을 요청하면 본인의 인증수단으로 완료합니다. 새 계정을 만들기 위한 Sign up은 이번 절차에 필요하지 않습니다.',79,737,468,10,color=GRAY)
end()

begin('03  R2 사용 신청','무료 범위와 과금 조건을 확인합니다','아직 R2를 사용하지 않는 계정에는 시작 화면이 나타납니다. 무료 한도를 넘는 사용량에는 요금이 붙는 구독입니다.')
panel(205,300)
text('R2 시작',72,250,11,True,GRAY)
text('무료 월 사용량 포함',72,278,21,True)
for y,a,b in [(327,'저장소','10 GB/월 무료'),(362,'클래스 A 작업','100만 건/월 무료'),(397,'클래스 B 작업','1,000만 건/월 무료')]:
    text(a,72,y,11);text(b,300,y,11,True)
button('내 계정에 R2 구독 추가',72,447,281)
num(1,376,463)
y=531
y=step(1,'Standard 저장소의 무료 범위와 초과 요금을 확인합니다.',y)
y=step(2,'<b>내 계정에 R2 구독 추가</b>를 누릅니다. 결제수단이 없으면 다음 결제정보 화면이 열립니다.',y)
banner('기본요금이 $0이라고 해서 무제한 무료는 아닙니다.<br/>저장공간·파일을 쓰거나 읽는 횟수가 무료 범위를 넘으면 과금됩니다.',643,'warn')
para('계정에 이미 R2가 활성화되어 있다면 이 화면 대신 개요/버킷 목록이 보일 수 있습니다. 다시 신청할 필요 없이 8쪽의 완료 기준으로 확인합니다.',48,719,499,10,color=GRAY)
end()

begin('04  결제수단','저장된 카드를 불러오거나 직접 입력합니다','앞서 실제로 확인한 결제 화면에는 PayPal과 카드 입력이 있었고, 저장된 정보를 인증하는 창이 함께 표시됐습니다. 계정마다 표시 순서는 다를 수 있습니다.')
panel(211,333)
text('결제수단',70,254,15,True)
rect(70,290,455,102,LIGHT,r=6)
text('저장된 정보 사용',87,303,12,True)
text('본인 휴대전화/이메일로 받은 코드 입력',87,329,10)
rect(87,352,248,28,white,'#CBD3DB',4);text('6자리 인증 코드',98,358,9,False,GRAY)
text('대신 이메일로 코드 전송하기',347,359,8,False,BLUE)
field('카드 번호',70,411,455)
field('유효기간 (MM/YY)',70,472,216,'MM / YY')
field('보안 코드',309,472,216)
y=554
y=step(1,'<b>저장된 정보 사용</b> 창이 보이면, 본인 결제정보인지 확인하고 문자 또는 이메일 인증을 진행합니다.',y)
y=step(2,'직접 입력하려면 해당 창의 <b>닫기</b>를 눌러 카드 입력칸으로 이동합니다. 카드번호, 유효기간, 보안코드를 입력합니다.',y)
y=step(3,'카드사 인증창이 나오면 카드사 안내대로 완료합니다. 코드는 새로 받은 유효한 코드만 사용합니다.',y)
banner('카드와 인증번호를 매뉴얼에 적거나 화면 캡처로 공유하지 마세요.<br/>PayPal을 선택하면 결제수단 연결 과정이 달라질 수 있습니다.',723)
end()

begin('05  청구정보','카드에 연결할 청구정보를 입력합니다','화면을 아래로 내려 청구 주소를 확인합니다. 임의의 예시 주소를 넣지 말고 실제 청구정보에 맞춰 입력합니다.')
panel(207,355)
text('청구 주소',70,249,15,True)
for label,x,y,w,ph in [
('이름',70,286,215,''),('성',309,286,215,''),
('국가',70,349,455,'대한민국 / South Korea'),
('주소 1',70,412,455,'도로명·건물번호 등 실제 청구 주소'),
('주소 2',70,475,455,'층·호수 등 필요한 경우 입력')]:field(label,x,y,w,ph)
y=586
y=step(1,'이름·성, 국가, 주소를 입력합니다. 국가 목록에서 대한민국에 해당하는 항목을 선택합니다.',y)
y=step(2,'이어지는 <b>시 / 주 / ZIP 코드</b>는 실제 청구 주소와 우편번호에 맞춥니다. 국가 선택에 따라 필드가 달라질 수 있습니다.',y)
y=step(3,'조직 이름·계정 유형은 실제 청구 주체에 맞춥니다. VAT/GST 등 선택 항목은 해당 정보를 확인한 경우에만 입력합니다.',y)
para('입력칸이 빨갛게 표시되면 해당 칸의 오류 문구를 읽고 수정합니다. 카드 명의·주소 오류는 결제 등록 실패 원인이 될 수 있습니다.',48,744,499,9,color=GRAY)
end()

begin('06  최종 확인','동의 내용을 읽고 R2 활성화를 누릅니다','이 단계가 구독을 실제로 시작하는 마지막 단계입니다. 버튼을 누르기 전에 오른쪽 주문 요약과 무료 범위 초과 과금 조건을 확인합니다.')
panel(208,310)
rect(354,249,171,245,LIGHT,r=6)
text('주문 요약',371,264,12,True)
text('R2',371,298,16,True)
text('$0 /개월',371,329,18,True)
para('포함된 무료 사용량<br/>+ 무료 한도 초과분 과금',371,372,139,10)
for y,lines,n in [(265,'서비스 약관 및<br/>개인정보 처리방침 동의',1),(350,'무료 한도를 초과한 사용량을<br/>카드에 청구하도록 허용',2)]:
    rect(73,y,14,14,white,'#9AA5B1',2); para(lines,99,y-3,235,10);num(n,61,y+7)
button('R2 활성화',73,449,253);num(3,338,466)
y=550
y=step(1,'약관·개인정보 처리방침을 읽고 동의 여부를 선택합니다.',y)
y=step(2,'무료 한도 초과분 과금과 구독 지속 조건을 확인한 후 해당 동의 항목을 선택합니다.',y)
y=step(3,'<b>R2 활성화</b>를 한 번 누르고 처리 결과를 기다립니다. 오류가 나오면 내용을 확인한 뒤 수정합니다.',y)
banner('저장된 카드가 있으면 앞쪽 시작 화면의 “내 계정에 R2 구독 추가”로<br/>완료될 수 있습니다. 이미 활성화했다면 다시 신청할 필요가 없습니다.',717,'warn')
end()

begin('07  완료 확인','버킷 목록이 보이면 활성화된 상태입니다','아래는 구매 완료 후 직접 확인한 R2 화면입니다. 통계 전용 버킷은 이어지는 개발 작업에서 만든 것이므로, 처음 활성화한 직후에는 목록이 비어 있어도 됩니다.')
active_image=OUT/'captures/07-r2-active.jpg'
from PIL import Image
im=Image.open(active_image); iw,ih=im.size
x0,y0,x1,y1=280,225,1280,545
tx,ty,tw,th=48,222,499,160
scale=tw/(x1-x0)
c.saveState(); pp=c.beginPath(); pp.rect(tx,H-ty-th,tw,th);c.clipPath(pp,stroke=0,fill=0)
c.drawImage(ImageReader(im),tx-x0*scale,H-ty-ih*scale+y0*scale,width=iw*scale,height=ih*scale)
c.restoreState()
text('실제 화면 캡처 · 2026.12.11 · 목록 부분 발췌',48,391,8,False,GRAY)
text('완료 체크리스트',48,426,15,True)
y=463
for i,s in enumerate(['R2 개요에 <b>버킷 생성</b>과 목록이 표시됩니다. 아직 버킷이 없어도 활성화는 완료될 수 있습니다.','구매 직후 “접근 권한이 없습니다”가 남으면 한 번 새로고침해 확인합니다. 이번 계정에서는 새로고침 후 목록이 정상 표시됐습니다.','계속 오류가 남으면 로그인 계정과 권한을 확인합니다. 구매 완료와 기존 카드 등록은 서로 다른 단계입니다.'],1): y=step(i,s,y)
banner('이번 작업: 비공개 bni-statistics 버킷과 통계 서버 연결 완료.<br/>실제 통계 첫 집계·예약작업 전환·CMS 새 대문 발행은 아직 남아 있습니다.',621)
text('참고 문서와 요금 확인',48,697,11,True)
for label,url,y in [('Cloudflare R2 시작 안내','https://developers.cloudflare.com/r2/get-started/',725),('Cloudflare R2 최신 요금표','https://developers.cloudflare.com/r2/pricing/',747)]:
    text(label,48,y,9,False,BLUE); c.linkURL(url,(48,H-y-14,260,H-y),relative=0)
para('화면은 2026.12.11 기준입니다. 요금표에는 향후 저장단가 변경 안내가 있으므로, 신청 시점의 화면과 공식 요금표를 함께 확인하세요.',279,719,268,9,color=GRAY)
end()

begin('08  카드 오류가 날 때','결제수단 등록과 R2 활성화를 구분합니다','이번에는 기존 카드로 등록을 시도할 때 오류가 났고, 사용자가 다른 카드 등록 후 R2 구매 완료를 알려주었습니다. 카드 교체가 모든 오류의 해결책이라는 뜻은 아닙니다.')
error_image=Path('C:/Users/Gram/Desktop/스크린샷 2026-12-11 114048.png')
if error_image.exists():
    error_im=Image.open(error_image)
    ew,eh=error_im.size
    ewidth=400; eheight=ewidth*eh/ew
    c.drawImage(ImageReader(error_im),97,H-210-eheight,width=ewidth,height=eheight)
text('사용자 제공 실제 오류 화면 · 결제정보 미포함',97,409,8,False,GRAY)
y=448
for i,s in enumerate(['<b>카드 등록 실패:</b> “결제 방식 변경”으로 다른 사용 가능한 카드를 선택하거나, 기존 카드의 청구 주소·유효기간·CVC와 추가 인증 여부를 확인합니다.','<b>카드 등록 성공:</b> 청구 화면에 카드가 있어도 R2는 아직 미활성화일 수 있습니다. R2 메뉴로 돌아가 구독 시작 절차를 완료합니다.','<b>계속 실패:</b> 카드사에 Cloudflare 승인 요청과 거절 사유를 확인합니다. 다른 카드도 실패하면 Cloudflare 지원 → 청구로 문의합니다.'],1): y=step(i,s,y)
banner('지원 문의에는 발생 시각·오류 문구·진행 단계를 적습니다.<br/>카드 전체번호·CVC·인증번호는 보내지 않습니다.',684)
text('Cloudflare 결제 오류 안내',48,754,9,False,BLUE)
c.linkURL('https://developers.cloudflare.com/billing/troubleshoot/troubleshoot-failed-payments/',(48,H-768,310,H-754),relative=0)
end()
c.save()
assert page==9
print(json.dumps({'pdf':str(path),'pages':page,'status':'activation-confirmed-with-illustrations','actual_capture':'login-and-r2-overview-with-user-error-screen'},ensure_ascii=True))
