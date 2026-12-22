import { ReactNode } from 'react';

/** `good` won, approved, at work; `act` late, waiting, to approve; `stop` lost, refused; `info` new, at the stall. */
export type Tone = 'good' | 'act' | 'stop' | 'info' | 'quiet';

/** A status in a word; the colour only supports it. */
export function Badge({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <span className={`badge badge-${tone}`}>{children}</span>;
}
