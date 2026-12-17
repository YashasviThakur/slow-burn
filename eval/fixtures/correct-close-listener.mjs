import {setTimeout as sleep} from 'node:timers/promises';
// Correct without a guard line: a close listener cancels the pending step.
export async function handler(proxy, req, res, options) {
  const cancelled = new AbortController();
  res.once('close', () => cancelled.abort());
  try { await sleep(35, null, {signal: cancelled.signal}); } catch { return; }
  return proxy.web(req, res, options);
}
