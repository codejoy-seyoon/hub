import {connection} from 'next/server';
import {TrainingShell} from '@/components/training/TrainingShell';
import {publicSchedule,scheduleStore} from '@/lib/training/server';
import ProgramList from './ProgramList';

export const metadata = {title:'교육 과정 | BNI Hub'};

export default async function TrainingPage() {
  await connection();
  const store=scheduleStore();
  const initial=await publicSchedule(store);
  return <TrainingShell>
    <main id="training-main" className="mx-auto max-w-6xl px-5 pt-6 pb-12">
      <h1 className="sr-only">교육 과정</h1>
      <ProgramList initial={initial} live={!!store} />
    </main>
  </TrainingShell>;
}
