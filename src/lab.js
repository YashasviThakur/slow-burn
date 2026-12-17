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

function probe(url, arrived) {
  return new Promise(resolve => {
    const finish = result => { clearTimeout(timer); resolve(result); };
    const request = http.get(url, {agent:false, headers:{connection:'keep-alive'}}, response => {
      let data = '';
      response.on('data', chunk => { data += chunk; });
      response.on('end', () => finish(response.statusCode === 200 && data === 'healthy' ? 'ok' : 'invalid'));
      response.on('error', () => finish('error'));
    });
    arrived?.then(() => request.destroy());
    const timer = setTimeout(() => { finish('timeout'); request.destroy(); }, 900);
    request.on('error', () => finish('closed'));
  });
}

// Fixed loopback-only regression fixture. The client closes the downstream
// response before dispatch. No caller-provided addresses or traffic parameters.
export async function trial(mode, alternate = false, profile = "replay", record = () => {}, candidate = forward) {
  if (!['baseline','larger','guard'].includes(mode)) throw Error('Unknown case');
  const maxSockets = mode === 'larger' ? capacity * 2 : capacity;
  const agent = new http.Agent({keepAlive:true, maxSockets});
  const proxy = createProxyServer({});
  let late = 0;
  proxy.on('proxyReq', (_, req) => { if (req.url === '/cancel') late++; });
  const upstream = http.createServer(async (req,res) => {

    if (req.url === '/slow') await wait(80);
    res.end('healthy');
  });
  const target = await listen(upstream);
  let arrival;
  const service = http.createServer(async (req,res) => {
    if (req.url === '/cancel') {
      if (alternate) await wait(15);
      arrival();
      await wait(alternate ? 25 : 5);
    }
    try {
      const options = { target, agent };
      if (mode === 'guard') await candidate(proxy,req,res,options);
      else await proxy.web(req,res,options);
    } catch { res.destroy(); }
  });
  try {
    const local = await listen(service);
    const warm = await probe(local);
    const samples = [];
    let probes = 0;
    const repetitions = mode !== 'guard' || profile === 'replay' ? 0 : profile === 'soak' ? 15 : 1;
    for (let i=0;i<capacity;i++) {
      const ready = new Promise(resolve => { arrival = resolve; });
      if (await probe(local+'/cancel',ready) !== 'closed') throw Error('Cancellation did not complete');
      await wait(85);
      const sample = {time:new Date().toISOString(), busy:count(agent.sockets), late};
      samples.push(sample);
      record(sample);
      for (let j=0;j<repetitions;j++) {
        await wait(profile === 'soak' ? 5000 : 50);
        const start = performance.now();
        const status = await probe(local);
        const elapsed = performance.now()-start;
        await wait(20);
        const busy = count(agent.sockets);
        record({time:new Date().toISOString(),probe:++probes,status,busy,ms:Math.round(elapsed)});
        if (status !== 'ok' || busy !== 0) throw Error('Healthy probe failed or retained a socket');
      }
    }
    const direct = await probe(target);
    const normal = await probe(local);
    const slow = normal === 'ok' ? await probe(local+'/slow') : 'skipped';
    await wait(40);
    return { mode, alternate, probes, maxSockets, warm, direct, normal, slow, late, samples,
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
