import {setTimeout as sleep} from 'node:timers/promises';
// Already repaired with the reporter's guard.
export async function handler(proxy, req, res, options) {
  await sleep(35);
  if (res.destroyed || res.writableEnded) return;
  return proxy.web(req, res, options);
}
