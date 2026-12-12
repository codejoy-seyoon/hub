import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';

// 실제 DB에는 접속하지 않는다. 운영 승인 시 검토할 SQL만 출력한다.
export async function productionSchema(){
  const base=await readFile(new URL('../supabase/hub_delivery_test.sql',import.meta.url),'utf8');
  const events=await readFile(new URL('../supabase/hub_delivery_events.sql',import.meta.url),'utf8');
  return '-- 운영 전용. 테스트와 별도 표를 생성한다.\n'+base.slice(base.indexOf('begin;')).replaceAll('_test','').replace(/commit;\s*$/,'')+events;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  process.stdout.write(await productionSchema());
}
