"""Prepare a reviewed wrapper copy; never edit the scheduled script or run a task.
Output may contain existing private notification configuration: runtime/ is ignored.
"""
from pathlib import Path
import ast
import hashlib
import json

SOURCE=Path(r'C:\Users\Gram\scripts\daily_korea_stats.py')
EXPECTED='8ff46131a24b03e81cdab5102ce1f5a5d82f23ca56388556f5522ce3c1823db0'
GAS_SOURCE=Path(r'C:\Users\Gram\scripts\appscript_webhook.gs')
GAS_EXPECTED='c9a248d10c239e3d349063d9aec03552fccc4e6adafb75af3054cd0fd900eaed'
def prepare():
    raw=SOURCE.read_bytes()
    if hashlib.sha256(raw).hexdigest()!=EXPECTED: raise RuntimeError('예약 래퍼가 변경되어 다시 검토해야 합니다.')
    text=raw.decode('utf-8-sig')
    old='SCRIPT = r"C:\\Users\\Gram\\.claude\\skills\\bni-korea-stats-update\\update_korea_stats.py"'
    new='SCRIPT = r"C:\\DEV\\bni-one\\ops\\connect-statistics\\publish_stats.py"'
    assert text.count(old)==1
    text=text.replace(old,new)
    old='if res.get("status") != "OK" or not res.get("live_verified"):'
    new='if res.get("status") != "OK" or not res.get("feed_verified") or res.get("verification_target") != "cloudflare":'
    assert text.count(old)==1
    text=text.replace(old,new)
    text=text.replace('live_verified={res.get(\'live_verified\')}', 'feed_verified={res.get(\'feed_verified\')}')
    text=text.replace('"live_verified": bool(res.get("live_verified")) if ok else False,',
        '"live_verified": False, "feed_verified": bool(res.get("feed_verified")) if ok else False, "verification_target": "cloudflare",')
    text=text.replace('회 모두 실패 — 라이브 미갱신.', '회 모두 실패 — 공통 통계 갱신 확인 실패.')
    tree=ast.parse(text)
    node=next(n for n in tree.body if isinstance(n,ast.FunctionDef) and n.name=='failure_sms')
    lines=text.splitlines(keepends=True)
    lines[node.body[0].lineno-1:node.end_lineno]=[
        '    return f"[확인 필요] BNI 공통 통계 갱신 확인 실패 {start:%m/%d} ({n}회 시도). 마지막 검증값은 유지됩니다. 사유: {why[:120]}"\n'
    ]
    text=''.join(lines)
    ast.parse(text)
    destination=Path(__file__).parent/'runtime'
    destination.mkdir(exist_ok=True)
    (destination/'daily_korea_stats.cloudflare.py').write_text(text,encoding='utf-8')
    manifest={'original':str(SOURCE),'originalSha256':EXPECTED,'candidate':str(destination/'daily_korea_stats.cloudflare.py'),
              'candidateSha256':hashlib.sha256(text.encode()).hexdigest(),'applied':False}
    (destination/'cutover-manifest.json').write_text(json.dumps(manifest,indent=2),encoding='utf-8')
    gas_raw=GAS_SOURCE.read_bytes()
    if hashlib.sha256(gas_raw).hexdigest()!=GAS_EXPECTED: raise RuntimeError('감시 코드가 변경되어 다시 검토해야 합니다.')
    gas=gas_raw.decode('utf-8-sig')
    start=gas.index('function _fetchLive() {')
    end=gas.index('\nfunction watchdog()',start)
    gas=gas[:start]+(Path(__file__).parent/'watchdog-fetch.gs').read_text(encoding='utf-8')+'\n'+gas[end:]
    gas=gas.replace("var LIVE_URL = 'https://bnikorea.com/ko/index';", "var LIVE_URL = 'https://stats.bnikorea.com/v1/korea';")
    gas=gas.replace('    live = _fetchLive();', "    live = _fetchLive();\n    if (live.membershipAsOf !== today) problems.push('오늘 날짜의 공통 통계가 아닙니다. 마지막 집계: ' + live.collectedAt);")
    gas=gas.replace('라이브 bnikorea.com 이 갱신되지 않았습니다','공통 통계 갱신이 확인되지 않았습니다')
    gas=gas.replace('라이브 bnikorea.com 숫자','공통 통계 숫자')
    gas=gas.replace('라이브 페이지','공통 통계').replace('홈페이지 숫자 확인 필요','공통 통계 확인 필요').replace('홈페이지 갱신 확인 안 됨','공통 통계 갱신 확인 안 됨')
    gas=gas.replace("  L.push('라이브: http://bnikorea.com/ko/index');", "  L.push('통계: ' + LIVE_URL);\n  L.push('대문: https://bnikorea.com/ko/index');")
    (destination/'appscript_webhook.cloudflare.gs').write_text(gas,encoding='utf-8')
    manifest.update(watchdogOriginal=str(GAS_SOURCE),watchdogOriginalSha256=GAS_EXPECTED,
        watchdogCandidateSha256=hashlib.sha256(gas.encode()).hexdigest())
    (destination/'cutover-manifest.json').write_text(json.dumps(manifest,indent=2),encoding='utf-8')
    print('전환 후보 생성 완료. 기존 래퍼·예약작업은 변경하지 않았습니다.')
if __name__=='__main__': prepare()
