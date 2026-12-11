"""Collect with the existing Connect routines; publish aggregates without opening CMS.

The operational scheduler is NOT changed merely by adding this file.
The existing script is loaded only at collection time; imports do not log in.
"""
from __future__ import annotations
import argparse
from datetime import datetime, timedelta, timezone
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import sys
import urllib.error
import urllib.request
from urllib.parse import urlparse
import uuid

KST = timezone(timedelta(hours=9))
COLLECTOR_HASH = '4bf1fa5efbda5bdb80d09bfed66dd4ca73aa0919480d3c02892850f913956edf'
DEFAULT_COLLECTOR = Path(r'C:\Users\Gram\.claude\skills\bni-korea-stats-update\update_korea_stats.py')

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None

class FeedNotInitialized(RuntimeError):
    pass

def request_json(endpoint, method='GET', payload=None, token='', local=False):
    url = urlparse(endpoint)
    if url.username or url.password or url.query or url.fragment or url.path != '/v1/korea':
        raise ValueError('통계 전용 주소를 확인하세요.')
    if url.scheme != 'https' and not (local and url.scheme == 'http' and url.hostname in ('127.0.0.1','localhost')):
        raise ValueError('운영 통계 전송에는 HTTPS가 필요합니다.')
    headers = {'Accept':'application/json','Cache-Control':'no-cache','User-Agent':'BNIKoreaStats/1.0'}
    if method == 'PUT':
        if len(token)<32: raise ValueError('게시 인증키가 설정되지 않았습니다.')
        headers.update({'Authorization':'Bearer '+token,'Content-Type':'application/json'})
    data = json.dumps(payload,separators=(',',':')).encode() if payload is not None else None
    req = urllib.request.Request(endpoint,data=data,headers=headers,method=method)
    try:
        with urllib.request.build_opener(NoRedirect()).open(req,timeout=20) as response:
            raw = response.read(8193)
            if len(raw)>8192: raise ValueError('통계 응답 크기 초과')
            return json.loads(raw)
    except urllib.error.HTTPError as error:
        if error.code == 503:
            try: detail = json.loads(error.read(8192))
            except Exception: detail = {}
            if detail.get('code') == 'NO_SNAPSHOT':
                raise FeedNotInitialized('아직 검증된 통계가 없습니다.') from None
        raise RuntimeError(f'통계 서버 응답 오류({error.code})') from None

def read_baseline(endpoint, module, bootstrap=False):
    try: return values_from_feed(request_json(endpoint))
    except FeedNotInitialized:
        if not bootstrap: raise RuntimeError('최초 게시 대조가 필요합니다. 운영 전환 절차의 --bootstrap 단계를 확인하세요.') from None
        baseline = module.fetch_live_values()
        if not baseline: raise RuntimeError('비교할 기존 통계를 확인하지 못했습니다.')
        return baseline

def values_from_feed(feed):
    if feed.get('schemaVersion')!=1 or feed.get('source')!='bni-connect' or feed.get('preview'):
        raise ValueError('운영 통계 원본이 아닙니다.')
    values = feed['values']
    return {'chapter':values['chapters'],'member':values['members'],
            'size':values['averageChapterSize'],'tyfcb_eok':values['businessEok']}

def make_snapshot(result, run_id, collected_at, method, preview=False):
    date = collected_at.astimezone(KST).date().isoformat()
    return {'schemaVersion':1,'source':'bni-connect','runId':run_id,
            'collectedAt':collected_at.isoformat(timespec='seconds'),
            'period':{'membershipAsOf':date,'businessFrom':'2018-01-01','businessThrough':date[:7]},
            'values':{'chapters':result['chapter'],'members':result['member'],
                      'averageChapterSize':result['size'],'businessEok':result['tyfcb_eok']},
            'verification':{'passed':True,'method':method},'preview':preview}

def publish_and_verify(endpoint, token, snapshot, local=False):
    reply = request_json(endpoint,'PUT',snapshot,token,local)
    if reply.get('ok') is not True or reply.get('runId')!=snapshot['runId']:
        raise RuntimeError('통계 저장 응답이 이번 실행과 다릅니다.')
    live = request_json(endpoint,local=local)
    if any(live.get(key)!=value for key,value in snapshot.items()):
        raise RuntimeError('공개 통계와 이번 집계 결과가 일치하지 않습니다.')
    return live

def load_collector(path):
    path = Path(path)
    if hashlib.sha256(path.read_bytes()).hexdigest()!=COLLECTOR_HASH:
        raise RuntimeError('Connect 집계 코드가 변경됐습니다. 호환성 검토 후 지문을 갱신하세요.')
    spec = importlib.util.spec_from_file_location('bni_existing_stats',path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module

def collect(module, baseline, run_id, headless=True):
    today = datetime.now(KST).date()
    user,password = module.read_credentials()
    with module.sync_playwright() as p:
        browser = p.chromium.launch(headless=headless)
        context = browser.new_context(accept_downloads=True,viewport={'width':1400,'height':900})
        try:
            page = context.new_page()
            module.login(page,user,password)
            module.go_legacy(page)
            stats = module.fetch_realtime_counts(page,today)
            reference = None
            try: reference = module.fetch_national_member_stats(page,today.strftime('%d/%m/%Y'))
            except Exception: module.log('교차 확인 불가: 전체 챕터를 다시 세어 확인합니다.')
            doubts = module.consistency_check(stats,reference)+[
                item for item in module.sanity_check({'chapter':stats['chapter'],'member':stats['member'],
                    'size':stats['size'],'tyfcb_eok':10**9},baseline) if '급변' in item]
            confirmed = False
            if doubts:
                active,passes = module.confirm_active_chapters(page,stats['active'],module._member_regions(stats['members']))
                stats = module.fetch_realtime_counts(page,today,active=active,members=stats['members'])
                confirmed = True
            tyfcb = module.fetch_chapter_tyfcb(page,today.strftime('%m/%Y'))
            result = {'chapter':stats['chapter'],'member':stats['member'],'size':stats['size'],'tyfcb_eok':module.krw_to_eok(tyfcb)}
            problems = module.sanity_check(result,baseline)
            if confirmed: problems=[item for item in problems if '급변' not in item]
            if problems: raise RuntimeError('집계 검증 실패: '+'; '.join(problems))
            completed = datetime.now(KST)
            if completed.date()!=today: raise RuntimeError('집계 중 날짜가 바뀌었습니다. 새 날짜로 다시 집계합니다.')
            return result,make_snapshot(result,run_id,completed,'recount' if confirmed else 'crosscheck')
        finally:
            context.close()
            browser.close()

def main(argv=None):
    parser=argparse.ArgumentParser(description='Connect 집계 → Cloudflare 공통 통계. CMS에는 접속하지 않습니다.')
    parser.add_argument('--apply',action='store_true')
    parser.add_argument('--headless',action='store_true')
    parser.add_argument('--bootstrap',action='store_true',help='최초 게시에만 기존 공개 CMS 숫자를 비교 기준으로 사용')
    parser.add_argument('--json-out',default='')
    parser.add_argument('--run-id',default='')
    parser.add_argument('--collector',default=str(DEFAULT_COLLECTOR))
    parser.add_argument('--config',default=str(Path(__file__).parent/'runtime'/'settings.json'))
    args=parser.parse_args(argv)
    result={'run_id':args.run_id or uuid.uuid4().hex,'status':'FAIL','stage':'configuration',
            'verification_target':'cloudflare','feed_verified':False,'live_verified':False,
            'saved':False,'published':False,'started_at':datetime.now(KST).isoformat(timespec='seconds')}
    code=1
    try:
        config=json.loads(Path(args.config).read_text(encoding='utf-8-sig')) if Path(args.config).exists() else {}
        endpoint=os.environ.get('BNI_STATISTICS_URL') or config.get('endpoint','')
        token=os.environ.get('BNI_STATS_WRITE_TOKEN') or config.get('writeToken','')
        if not endpoint or (args.apply and len(token)<32): raise ValueError('통계 주소·게시 인증키 설정을 확인하세요.')
        module=load_collector(args.collector)
        result['stage']='baseline'
        baseline=read_baseline(endpoint,module,args.bootstrap)
        result['live_before']=baseline
        result['stage']='collect'
        values,snapshot=collect(module,baseline,result['run_id'],args.headless)
        result.update(values)
        result['collected_at']=snapshot['collectedAt']
        if args.apply:
            result['stage']='cloudflare_publish'
            live=publish_and_verify(endpoint,token,snapshot)
            result.update(status='OK',stage='done',feed_verified=True,live_after=values_from_feed(live),
                          verify_note='Cloudflare 공통 통계 저장·공개 응답 대조 완료 / CMS 발행 없음')
        else:
            result.update(status='DRY_RUN',stage='collected',verify_note='집계 완료 / 외부 게시 없음')
        code=0
    except Exception as error:
        result['error']=f"[{result['stage']}] {type(error).__name__}: {error}"
        print(result['error'])
    result['finished_at']=datetime.now(KST).isoformat(timespec='seconds')
    if args.json_out:
        destination=Path(args.json_out);destination.parent.mkdir(parents=True,exist_ok=True)
        temporary=destination.with_suffix(destination.suffix+'.tmp')
        temporary.write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8')
        temporary.replace(destination)
    return code

if __name__=='__main__':
    if hasattr(sys.stdout,'reconfigure'): sys.stdout.reconfigure(encoding='utf-8')
    raise SystemExit(main())
