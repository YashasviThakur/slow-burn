import {setTimeout as sleep} from 'node:timers/promises';
// The dispatch sits in a helper called after an awaited step.
export async function handler(proxy, req, res, options) {
  function send() {
    return proxy.web(req, res, options);
  }
  await sleep(35);
  return send();
}
