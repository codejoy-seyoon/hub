import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const command = process.argv[2] ?? 'build';
if (!['build', 'preview', 'deploy'].includes(command)) throw new Error('build, preview, deploy 중 하나를 지정하세요.');
const config = 'wrangler.hub-test.jsonc';
const text = readFileSync(config, 'utf8');
if (!text.includes('"name": "bni-hub-test"') || !text.includes('"routes": []')) throw new Error('Hub 테스트 전용 설정을 확인하세요.');
const env = { ...process.env, BNI_HUB_APP: '1', NEXT_PUBLIC_STORE_BASE: '/store', HUB_DEPLOYMENT_STAGE: 'test' };
// Payment/Store credentials must not be inherited by the test build/deployment.
for (const key of ['SUPABASE_STORE_JWT', 'TOSS_SECRET_KEY', 'NEXT_PUBLIC_TOSS_CLIENT_KEY']) env[key] = '';
const result = spawnSync(process.execPath, [resolve('node_modules/@opennextjs/cloudflare/dist/cli/index.js'), command, '-c', config], { stdio: 'inherit', env });
if (result.error) throw result.error;
process.exit(result.status ?? 1);
