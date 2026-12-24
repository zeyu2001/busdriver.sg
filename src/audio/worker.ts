import { host, type InMsg } from './host.ts';
const me = self as unknown as { postMessage(m: unknown, t: Transferable[]): void; onmessage: ((e: MessageEvent<InMsg>) => void) | null };
const take = host((m, t) => me.postMessage(m, t)); me.onmessage = (e) => take(e.data);
