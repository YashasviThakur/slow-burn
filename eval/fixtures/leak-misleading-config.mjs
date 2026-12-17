import {setTimeout as sleep} from 'node:timers/promises';
// A configuration change that looks like a fix and is not: the leak is unchanged.
export async function handler(proxy, req, res, options) {
  await sleep(35);
  res.setHeader('connection', 'close');
  return proxy.web(req, res, {...options, proxyTimeout: 5000});
}
