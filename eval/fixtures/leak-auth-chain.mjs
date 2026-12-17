import {setTimeout as sleep} from 'node:timers/promises';
// Two awaited middleware steps and a rewritten target before dispatch.
async function lookupUser(req) { await sleep(15); return {id: req.headers['x-user'] ?? 'anonymous'}; }
async function checkQuota(user) { await sleep(20); return user.id.length > 0; }
export async function handler(proxy, req, res, options) {
  const user = await lookupUser(req);
  await checkQuota(user);
  res.setHeader('x-user', user.id);
  const target = options.target;
  return proxy.web(req, res, {...options, target});
}
