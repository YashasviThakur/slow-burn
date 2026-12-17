import http from 'node:http';
import { once } from 'node:events';
import { setTimeout as wait } from 'node:timers/promises';
import { createProxyServer } from 'httpxy';
import { forward } from './guard.js';

const capacity = 4;
const count = pool => Object.values(pool).reduce((n, list) => n + list.length, 0);
async function listen(server) {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return 'http://127.0.0.1:' + server.address().port;
}

function probe(url) {
  return new Promise(resolve => {
    const finish = result => { clearTimeout(timer); resolve(result); };
    const request = http.get(url, {agent:false, headers:{connection:'keep-alive'}}, response => {
      let data = '';
      response.on('data', chunk => { data += chunk; });
      response.on('end', () => finish(response.statusCode === 200 && data === 'healthy' ? 'ok' : 'invalid'));
      response.on('error', () => finish('error'));
    });
    const timer = setTimeout(() => { finish('timeout'); request.destroy(); }, 900);
    request.on('error', () => finish('closed'));
  });
}

// Fixed loopback-only regression fixture. The server simulates a closed downstream
// response before dispatch. No caller-provided addresses or traffic parameters.
export async function trial(mode, alternate = false) {
  if (!['baseline','larger','guard'].includes(mode)) throw Error('Unknown case');
  const maxSockets = mode === 'larger' ? capacity * 2 : capacity;
  const agent = new http.Agent({keepAlive:true, maxSockets});
  const proxy = createProxyServer({});
  let late = 0;
  const upstream = http.createServer(async (req,res) => {
    if (req.url === '/cancel') late++;
    if (req.url === '/slow') await wait(80);
    res.end('healthy');
  });
  const target = await listen(upstream);
  const service = http.createServer(async (req,res) => {
    if (req.url === '/cancel') {
      if (alternate) await wait(15);
      res.destroy();
      await wait(alternate ? 25 : 5);
    }
    try {
      const options = { target, agent };
      if (mode === 'guard') await forward(proxy,req,res,options);
      else await proxy.web(req,res,options);
    } catch { res.destroy(); }
  });
  try {
    const local = await listen(service);
    const warm = await probe(local);
    const samples = [];
    for (let i=0;i<capacity;i++) {
      if (await probe(local+'/cancel') !== 'closed') throw Error('Cancellation did not complete');
      await wait(85);
      samples.push({time:new Date().toISOString(), busy:count(agent.sockets), late});
    }
    const direct = await probe(target);
    const normal = await probe(local);
    const slow = normal === 'ok' ? await probe(local+'/slow') : 'skipped';
    await wait(40);
    return { mode, alternate, maxSockets, warm, direct, normal, slow, late, samples,
      residual:count(agent.sockets), queued:count(agent.requests) };
  } finally {
    agent.destroy();
    for (const server of [service,upstream]) {
      server.close();
      server.closeAllConnections();
    }
  }
}

export function verdict(r) {
  if (r.direct !== 'ok' || r.warm !== 'ok') return 'INCONCLUSIVE';
  if (r.maxSockets !== capacity) return 'REJECT: capacity changed';
  if (r.normal !== 'ok' || r.slow !== 'ok') return 'FAIL: service impaired';
  if (r.late || r.residual || r.queued || r.samples.some(s => s.busy)) return 'FAIL: retained work';
  return 'PASS';
}
