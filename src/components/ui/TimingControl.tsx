'use client';
// Elapsed or moving time, for every time and best in the app. Saved with the runner's settings.
import type { Timing } from '@/core/types';
import { Segmented } from './Controls';

export const TIMING_HINT = 'Elapsed counts every second from start to finish, stops included. Strava uses it for best efforts and races. Moving leaves out the time you were stopped.';

export function TimingControl({ value, onChange }: { value: Timing; onChange(t: Timing): void }) {
  return <Segmented<Timing> label="Time" value={value} options={[['elapsed', 'Elapsed'], ['moving', 'Moving']]} onChange={onChange} />;
}
