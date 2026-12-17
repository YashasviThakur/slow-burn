import {setTimeout as sleep} from 'node:timers/promises';
// Guarded, with harmless variation in how long the middleware takes.
let n = 0;
export async function handler(proxy, req, res, options) {
  await sleep(5 + (n++ * 17) % 55);
  if (res.closed || res.writableEnded) return;
  return proxy.web(req, res, options);
}
