import {setTimeout as sleep} from 'node:timers/promises';
// The same defect with different parameter names. Beyond the guard grammar (req, res) and the
// Scout pattern, so the expected outcome is a missed repair, reported as such.
export async function handler(upstreamProxy, request, response, opts) {
  await sleep(35);
  return upstreamProxy.web(request, response, opts);
}
