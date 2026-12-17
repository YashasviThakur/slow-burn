import {setTimeout as sleep} from 'node:timers/promises';
// No socket leak, but the application itself fails some normal requests in both arms.
let n = 0;
export async function handler(proxy, req, res, options) {
  await sleep(35);
  if (res.destroyed || res.writableEnded) return;
  if (req.url !== '/end' && n++ % 3 === 0) { res.statusCode = 500; res.end('flaky'); return; }
  return proxy.web(req, res, options);
}
