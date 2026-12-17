import {setTimeout as sleep} from 'node:timers/promises';
// Already repaired with an equivalent guard written differently.
export async function handler(proxy, req, res, options) {
  await sleep(35);
  if (req.readableAborted || res.writableEnded) return;
  return proxy.web(req, res, options);
}
