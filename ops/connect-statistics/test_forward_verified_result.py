import copy
from datetime import datetime
from unittest import TestCase, main
from forward_verified_result import checked_snapshot, KST

class ResultTests(TestCase):
    def result(self):
        return {'status':'OK','stage':'done','mode':'apply','live_verified':True,'error':'',
                'run_id':'20261211162337-1','started_at':'2026-12-11T16:23:37',
                'finished_at':'2026-12-11T16:35:33','chapter':99,'member':3396,'size':34.3,'tyfcb_eok':19268,
                'live_after':{'chapter':99,'member':3396,'size':34.3,'tyfcb_eok':19268},
                'crosscheck':{'chapter':99,'member':3396,'size':34.3}}
    def check(self, result):
        return checked_snapshot(result,datetime(2026,12,11,17,tzinfo=KST))
    def test_actual_completion_time_and_only_aggregates(self):
        result=self.result();result['private_contact']='must-not-leave-pc'
        snapshot=self.check(result)
        self.assertEqual(snapshot['collectedAt'],'2026-12-11T16:35:33+09:00')
        self.assertEqual(snapshot['values']['members'],3396)
        self.assertNotIn('private_contact',str(snapshot))
        self.assertFalse(snapshot['preview'])
    def test_failed_dry_run_unverified_or_mismatch_cannot_publish(self):
        for key,value in [('status','FAIL'),('mode','dry-run'),('stage','publish'),('live_verified',False),('live_after',{})]:
            result=self.result();result[key]=value
            with self.assertRaises(ValueError):self.check(result)
    def test_crosscheck_or_recount_required(self):
        result=self.result();result['crosscheck']={}
        with self.assertRaises(ValueError):self.check(result)
        result['verify_note']='2회 세어 확정(99개)'
        self.assertEqual(self.check(result)['verification']['method'],'recount')
    def test_small_member_gap_passes_like_collector_but_chapter_gap_does_not(self):
        result=self.result();result['crosscheck']={'chapter':99,'member':3394,'size':34.3}
        self.assertEqual(self.check(result)['verification']['method'],'crosscheck')
        result['crosscheck']={'chapter':98,'member':3396,'size':34.3}
        with self.assertRaises(ValueError):self.check(result)
        result['crosscheck']={'chapter':99,'member':3000,'size':34.3}
        with self.assertRaises(ValueError):self.check(result)
    def test_invalid_date_average_and_number(self):
        for key,value in [('started_at','2026-12-10T16:00:00'),('finished_at','2026-12-12T18:00:00'),('size',30),('member',True),('chapter',0)]:
            result=self.result();result[key]=value
            with self.assertRaises(ValueError):self.check(result)

if __name__ == '__main__':main()
