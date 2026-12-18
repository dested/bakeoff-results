// Web Worker: renders all sound buffers off the main thread and streams them back one by one.
import { runJob, type JobSpec } from './jobs';

interface WorkerScope { onmessage: ((e: MessageEvent) => void) | null; postMessage(m: unknown, t?: Transferable[]): void }
const scope = self as unknown as WorkerScope;

scope.onmessage = (e: MessageEvent) => {
  const jobs = (e.data as { jobs: JobSpec[] }).jobs;
  for (const j of jobs) {
    try {
      const res = runJob(j);
      scope.postMessage(res, res.chans.map(c => c.buffer as ArrayBuffer));
    } catch (err) {
      scope.postMessage({ id: j.id, error: String(err) });
    }
  }
  scope.postMessage({ done: true });
};
