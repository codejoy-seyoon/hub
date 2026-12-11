import importlib.util
from pathlib import Path
from datetime import datetime,timezone,timedelta
from unittest import TestCase,main
from unittest.mock import patch,MagicMock
import types

spec=importlib.util.spec_from_file_location('publisher',Path(__file__).with_name('publish_stats.py'))
publisher=importlib.util.module_from_spec(spec);spec.loader.exec_module(publisher)

class Tests(TestCase):
    def snapshot(self):
        return publisher.make_snapshot({'chapter':99,'member':3390,'size':34.2,'tyfcb_eok':19256},
            'test_run_0001',datetime(2026,12,11,17,tzinfo=timezone(timedelta(hours=9))),'crosscheck')
    def test_snapshot_contains_only_aggregates(self):
        data=self.snapshot()
        self.assertEqual(data['period']['membershipAsOf'],'2026-12-11')
        self.assertEqual(set(data['values']),{'chapters','members','averageChapterSize','businessEok'})
    def test_publish_requires_readback_of_same_run(self):
        data=self.snapshot()
        with patch.object(publisher,'request_json',side_effect=[{'ok':True,'runId':data['runId']},data]):
            self.assertEqual(publisher.publish_and_verify('https://stats.example/v1/korea','x'*32,data),data)
        with patch.object(publisher,'request_json',side_effect=[{'ok':True,'runId':data['runId']},{**data,'runId':'wrong_run'}]):
            with self.assertRaises(RuntimeError):publisher.publish_and_verify('https://stats.example/v1/korea','x'*32,data)
    def test_rejects_credentials_in_url_and_plain_http(self):
        for url in ['http://stats.example/v1/korea','https://secret@stats.example/v1/korea','https://stats.example/v1/korea?token=x']:
            with self.assertRaises(ValueError):publisher.request_json(url)
    def test_bootstrap_only_for_empty_feed_not_outage(self):
        module=MagicMock()
        module.fetch_live_values.return_value={'chapter':99,'member':3390,'size':34.2,'tyfcb_eok':19256}
        with patch.object(publisher,'request_json',side_effect=publisher.FeedNotInitialized()):
            with self.assertRaises(RuntimeError):publisher.read_baseline('https://stats.example/v1/korea',module)
            self.assertEqual(publisher.read_baseline('https://stats.example/v1/korea',module,True)['chapter'],99)
        module.reset_mock()
        with patch.object(publisher,'request_json',side_effect=RuntimeError('outage')):
            with self.assertRaises(RuntimeError):publisher.read_baseline('https://stats.example/v1/korea',module,True)
        module.fetch_live_values.assert_not_called()
    def test_collection_never_uses_cms_functions(self):
        module=MagicMock()
        stats={'chapter':99,'member':3390,'size':34.2,'active':{},'members':{}}
        module.read_credentials.return_value=('test','test')
        module.fetch_realtime_counts.return_value=stats
        module.consistency_check.return_value=[]
        module.sanity_check.return_value=[]
        module.krw_to_eok.return_value=19256
        values,snapshot=publisher.collect(module,None,'test_run_0001')
        self.assertEqual(values['member'],3390)
        self.assertEqual(snapshot['verification']['method'],'crosscheck')
        module.update_cms_widget.assert_not_called();module.publish_site.assert_not_called()
    def test_recount_logic_preserved(self):
        module=MagicMock()
        module.read_credentials.return_value=('test','test')
        module.fetch_realtime_counts.return_value={'chapter':99,'member':3390,'size':34.2,'active':{},'members':{}}
        module.consistency_check.return_value=['비교 불일치']
        module.sanity_check.return_value=[]
        module.confirm_active_chapters.return_value=({},2)
        module.krw_to_eok.return_value=19256
        _,snapshot=publisher.collect(module,None,'test_run_0001')
        self.assertEqual(snapshot['verification']['method'],'recount')
        module.confirm_active_chapters.assert_called_once()
        module.update_cms_widget.assert_not_called()

if __name__=='__main__':main()
