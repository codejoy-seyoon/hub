"""Forward a completed legacy result; never launch Connect or edit/publish CMS."""
from datetime import datetime, timedelta
from decimal import Decimal, ROUND_HALF_UP
import argparse
import hashlib
import json
from pathlib import Path
import re
from publish_stats import KST, COLLECTOR_HASH, DEFAULT_COLLECTOR, make_snapshot, publish_and_verify

BASE = Path(__file__).parent
RESULT = Path(r'C:\Users\Gram\scripts\logs\last_run.json')
WRAPPER = Path(r'C:\Users\Gram\scripts\daily_korea_stats.py')
WRAPPER_HASH = '9cce2daaea81ca3d6748ff363635dfe732a2176b7f59492256770fe5c9440c09'
MAX_CROSSCHECK_MEMBER_RATIO = 0.01  # update_korea_stats.py 의 같은 이름 값과 맞춘다

def checked_snapshot(result, now=None):
    now = now or datetime.now(KST)
    if (result.get('status') != 'OK' or result.get('stage') != 'done' or
            result.get('mode') != 'apply' or result.get('live_verified') is not True or result.get('error')):
        raise ValueError('기존 자동화의 검증 완료 결과가 아닙니다.')
    if not re.fullmatch(r'[A-Za-z0-9_-]{8,100}', result.get('run_id', '')):
        raise ValueError('집계 실행 번호가 올바르지 않습니다.')
    dates = []
    for name in ('started_at', 'finished_at'):
        value = datetime.fromisoformat(result[name])
        dates.append(value.replace(tzinfo=KST) if value.tzinfo is None else value.astimezone(KST))
    started, finished = dates
    if started > finished or started.date() != finished.date() or finished > now + timedelta(minutes=5):
        raise ValueError('기존 실행 시각과 집계 날짜를 확인하세요.')
    values = {key: result[key] for key in ('chapter', 'member', 'size', 'tyfcb_eok')}
    for key, maximum in (('chapter',100000), ('member',10000000), ('tyfcb_eok',100000000)):
        minimum = 0 if key == 'tyfcb_eok' else 1
        if type(values[key]) is not int or not minimum <= values[key] <= maximum:
            raise ValueError('집계 수치 범위 오류')
    average = float((Decimal(values['member']) / Decimal(values['chapter'])).quantize(Decimal('0.1'), rounding=ROUND_HALF_UP))
    if type(values['size']) not in (int, float) or values['size'] != average:
        raise ValueError('평균 챕터 크기가 일치하지 않습니다.')
    if result.get('live_after') != values:
        raise ValueError('기존 CMS 게시값과 집계값이 일치하지 않습니다.')
    reference = result.get('crosscheck') or {}
    # 기존 수집기(consistency_check)와 같은 기준: 챕터 수는 같아야 하고, 회원 수는 리포트(기간 집계)와
    # 실시간 집계의 차이가 MAX_CROSSCHECK_MEMBER_RATIO 이내면 교차 확인 통과로 본다.
    member_reference = reference.get('member')
    if (reference.get('chapter') == values['chapter'] and type(member_reference) is int and member_reference > 0
            and abs(member_reference - values['member']) / member_reference <= MAX_CROSSCHECK_MEMBER_RATIO):
        method = 'crosscheck'
    elif re.search(r'\d+회 세어 확정', result.get('verify_note') or ''):
        method = 'recount'
    else:
        raise ValueError('교차 확인 또는 재집계 근거가 없습니다.')
    # The legacy result contains completion time, not a precise report download time.
    # Preserve that original timestamp; never make old counts look newly collected.
    return make_snapshot(values, result['run_id'], finished, method)

def write_json(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix('.tmp')
    temporary.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding='utf-8')
    temporary.replace(path)

def forward(result_path=RESULT, config_path=BASE/'runtime/settings.json', state_path=BASE/'runtime/forward-state.json'):
    for path, expected in ((DEFAULT_COLLECTOR,COLLECTOR_HASH),(WRAPPER,WRAPPER_HASH)):
        if hashlib.sha256(path.read_bytes()).hexdigest() != expected:
            raise ValueError('기존 집계 프로그램 변경을 검토해야 합니다.')
    snapshot = checked_snapshot(json.loads(result_path.read_text(encoding='utf-8-sig')))
    fingerprint = hashlib.sha256(json.dumps(snapshot,sort_keys=True).encode()).hexdigest()
    previous = json.loads(state_path.read_text(encoding='utf-8')) if state_path.exists() else {}
    if previous.get('fingerprint') == fingerprint:
        return {'status':'UNCHANGED','runId':snapshot['runId'],'collectedAt':snapshot['collectedAt']}
    if datetime.now(KST) - datetime.fromisoformat(snapshot['collectedAt']) > timedelta(hours=6):
        raise ValueError('6시간 이내의 새 검증 결과를 기다립니다. 이전 통계는 유지됩니다.')
    config = json.loads(config_path.read_text(encoding='utf-8-sig'))
    if config.get('endpoint') != 'https://stats.bnikorea.com/v1/korea':
        raise ValueError('허용된 통계 게시 주소가 아닙니다.')
    live = publish_and_verify(config['endpoint'],config.get('writeToken',''),snapshot)
    result = {'status':'OK','runId':snapshot['runId'],'collectedAt':snapshot['collectedAt'],
              'values':snapshot['values'],'publishedAt':live['publishedAt'],'fingerprint':fingerprint}
    write_json(state_path,result)
    return result

def main():
    parser=argparse.ArgumentParser(description='기존 검증 결과를 Cloudflare에도 전달. 기존 CMS 변경 없음.')
    parser.add_argument('--check-only',action='store_true')
    args=parser.parse_args()
    try:
        result = checked_snapshot(json.loads(RESULT.read_text(encoding='utf-8-sig'))) if args.check_only else forward()
        print(json.dumps(result,ensure_ascii=False))
        if not args.check_only: write_json(BASE/'runtime/forward-last-attempt.json',result)
        return 0
    except Exception as error:
        result={'status':'WAITING_OR_ERROR','checkedAt':datetime.now(KST).isoformat(timespec='seconds'),
                'error':str(error)}
        write_json(BASE/'runtime/forward-last-attempt.json',result)
        print(json.dumps(result,ensure_ascii=False))
        return 1

if __name__ == '__main__':
    import sys
    if hasattr(sys.stdout,'reconfigure'): sys.stdout.reconfigure(encoding='utf-8')
    raise SystemExit(main())
