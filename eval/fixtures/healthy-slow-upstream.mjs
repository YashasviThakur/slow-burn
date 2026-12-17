import {setTimeout as sleep} from 'node:timers/promises';
// Guarded; the upstream is legitimately slow. Busy sockets come and go, and must not read as a leak.
export async function handler(proxy, req, res, options) {
  await sleep(35);
  if (res.destroyed || res.writableEnded) return;
  return proxy.web(req, res, options);
}
