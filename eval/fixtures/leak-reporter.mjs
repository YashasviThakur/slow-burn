import {setTimeout as sleep} from 'node:timers/promises';
// The reported shape: async middleware, then dispatch.
export async function handler(proxy, req, res, options) {
  await sleep(35);
  return proxy.web(req, res, options);
}
