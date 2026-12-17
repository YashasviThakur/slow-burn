// A compact, in-process version of the three-arm measurement, for the evaluation suite only.
// It runs a fixture handler behind real httpxy and a loopback upstream: `slots` trigger requests
// (completed in the control arm, disconnected after 10 ms in the original arm), healthy normal
// requests every cycle, a direct upstream probe, then `postCap` cycles with no triggers. Busy
// sockets are read from the agent after each cycle. It is not the canonical experiment
// (proof/measure.js keeps the load generator and the target in separate processes and runs for
// hours); it is small enough to repeat across many fixtures in about a minute.
import http from 'node:http';
import {once} from 'node:events';
import {setTimeout as sleep} from 'node:timers/promises';
import {createProxyServer} from 'httpxy';
import {trend} from '../proof/watch.js';
import {plan} from '../proof/store.js';

const size=pool=>Object.values(pool).reduce((n,list)=>n+list.length,0);
async function listen(server){server.listen(0,'127.0.0.1');await once(server,'listening');return server.address().port;}
function request(url,{abortMs,timeoutMs=450}={}){
  return new Promise(resolve=>{
    const req=http.get(url,{agent:false},res=>{
      let body='';
      res.on('data',c=>{body+=c;});
      res.on('end',()=>done(res.statusCode===200&&body==='healthy'?'ok':'invalid'));
      res.on('error',()=>done('error'));
    });
    const timer=setTimeout(()=>{done('timeout');req.destroy();},timeoutMs);
    let finished=false;
    function done(status){if(finished)return;finished=true;clearTimeout(timer);resolve(status);}
    req.on('error',()=>done(abortMs!==undefined?'cancelled':'error'));
    if(abortMs!==undefined)setTimeout(()=>req.destroy(),abortMs);
  });
}

export async function trial(handler,{arm,upstream='healthy',slots=6,postCap=plan.postCap,normal=2}={}){
  const origin=http.createServer(async(req,res)=>{
    if(upstream==='slow')await sleep(150);
    if(upstream==='outage'){res.statusCode=503;res.end('down');return;}
    res.end('healthy');
  });
  origin.keepAliveTimeout=60000;
  const target='http://127.0.0.1:'+await listen(origin);
  const agent=new http.Agent({keepAlive:true,maxSockets:slots});
  const proxy=createProxyServer({});
  proxy.on('error',()=>{});
  let late=0;
  proxy.on('proxyReq',(proxyReq,req,res)=>{if(res.destroyed)late++;});
  const service=http.createServer(async(req,res)=>{
    try{await handler(proxy,req,res,{target,agent});}catch{if(!res.destroyed)res.destroy();}
  });
  const local='http://127.0.0.1:'+await listen(service);
  const rows=[];
  try{
    for(let i=0;i<slots+postCap;i++){
      if(i<slots)await request(local+'/end',arm==='original'?{abortMs:10,timeoutMs:1000}:{timeoutMs:1000});
      await sleep(90);
      const results=await Promise.all(Array.from({length:normal},()=>request(local+'/')));
      const direct=await request(target+'/');
      await sleep(60);
      rows.push({i,busy:size(agent.sockets),peak:size(agent.requests),errors:results.filter(r=>r!=='ok').length,
        direct,late});
    }
  }finally{
    agent.destroy();
    for(const s of [service,origin]){s.close();s.closeAllConnections?.();}
  }
  const series=rows.slice(0,slots).map(r=>r.busy),tail=rows.slice(slots);
  const {slope,r2}=trend(series);
  const healthy=rows.every(r=>r.direct==='ok');
  const decision={slope,r2,upstream:healthy,
    leak:healthy&&slope>=plan.minimumSlope&&r2>=plan.minimumR2&&series.at(-1)>=slots*plan.minFraction&&tail.every(r=>r.errors>0),
    flat:healthy&&rows.every(r=>!r.errors&&!r.busy&&!r.peak)};
  // The Detective's view of an arm, in the same shape as proof/fix.js packet().
  const evidence={busy:rows.map(r=>r.busy),queue:rows.map(r=>r.peak),normalErrors:rows.reduce((n,r)=>n+r.errors,0),
    late,directHealthy:healthy,slope,r2};
  return {rows,decision,evidence};
}
