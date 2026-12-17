import { render } from './render';
self.onmessage = (e: MessageEvent<{ key: string; sr: number }>) => {
  const { key, sr } = e.data;
  try {
    const s = render(key, sr);
    (self as unknown as Worker).postMessage({ key, ...s }, s.ch.map((c) => c.buffer));
  } catch (err) { (self as unknown as Worker).postMessage({ key, error: String(err) }); }
};
