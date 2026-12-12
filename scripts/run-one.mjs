import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const [command = 'dev', ...args] = process.argv.slice(2);
if (!['dev', 'build', 'start'].includes(command)) throw new Error('dev, build, start 중 하나를 지정하세요.');
const result = spawnSync(process.execPath, [require.resolve('next/dist/bin/next'), command, ...args], {
  stdio: 'inherit', env: { ...process.env, NEXT_PUBLIC_STORE_BASE: '/store', BNI_HUB_APP: '1' },
});
if (result.error) throw result.error;
process.exit(result.status ?? 1);
