import {setTimeout as sleep} from 'node:timers/promises';
// The defect is present, but the upstream is failing too, so the measurements cannot attribute
// what they see. The right answer is to abstain.
export async function handler(proxy, req, res, options) {
  await sleep(35);
  return proxy.web(req, res, options);
}
