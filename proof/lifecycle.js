// Independent lifecycle verification for a proxy dispatch guard.
//
// The Verifier owns this file. The Fixer never receives it, its scenario names or its
// expectations: a rejected candidate is told only how many visible and how many held-out
// checks it failed. Ground truth comes from real Node objects on loopback, not from
// hand-written booleans:
//
//   1. End-to-end scenarios run the application handler, with the candidate guard in place,
//      behind real httpxy and a real upstream, and observe what actually happened: whether the
//      upstream request was dispatched, what the client received, and whether a pooled socket
//      stayed busy afterwards.
//   2. Captured states record the req/res lifecycle flags of a real response at an instant
//      that is hard to reach end to end (a response another middleware has just ended), and
//      evaluate the parsed guard predicate against them.
//
// Everything is loopback-only, bounded by timeouts, and torn down after each scenario.
import http from 'node:http';
import {once} from 'node:events';
import {setTimeout as sleep} from 'node:timers/promises';
import {createProxyServer} from 'httpxy';
import {predicateOf} from './grammar.js';

const size=pool=>Object.values(pool).reduce((n,list)=>n+list.length,0);
async function listen(server){
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  return server.address().port;
}
function close(...servers){
  for(const s of servers){s.close();s.closeAllConnections?.();}
}

// The Fixer's prompt states the required behaviour in words, which covers some held-out cases too.
export const SCENARIOS=[
  {id:'visible-abort',visible:true,method:'GET',abort:true,expect:{status:'aborted',dispatched:false,retained:0}},
  {id:'visible-normal',visible:true,method:'GET',expect:{dispatched:true,status:200}},
  {id:'heldout-post-abort',visible:false,method:'POST',body:'hello',abort:true,expect:{status:'aborted',dispatched:false,retained:0}},
  {id:'heldout-slow-body',visible:false,method:'POST',slowBody:['12345','67890'],expect:{dispatched:true,status:200,upstreamBody:'1234567890'}},
  {id:'heldout-slow-upstream',visible:false,method:'GET',path:'/slow',expect:{dispatched:true,status:200}},
  {id:'heldout-keepalive-reuse',visible:false,method:'GET',twice:true,expect:{dispatched:true,status:200}},
  // Something earlier read the (empty) request to its end: the client is still waiting.
  {id:'heldout-read-earlier',visible:false,method:'GET',drain:true,expect:{dispatched:true,status:200}}
];

function client(port,s,onHangUp){
  return new Promise(resolve=>{
    const headers={'x-scenario':s.id,connection:'keep-alive'};
    if(s.body)headers['content-length']=Buffer.byteLength(s.body);
    if(s.slowBody)headers['content-length']=s.slowBody.join('').length;
    const request=http.request({host:'127.0.0.1',port,method:s.method,path:s.path??'/',headers,agent:false},res=>{
      let body='';
      res.on('data',c=>{body+=c;});
      res.on('end',()=>finish({status:res.statusCode,body}));
      res.on('error',()=>finish({status:'error'}));
    });
    const timer=setTimeout(()=>{finish({status:'timeout'});request.destroy();},1500);
    function finish(r){clearTimeout(timer);resolve(r);}
    request.on('error',()=>finish({status:'aborted'}));
    if(s.body)request.write(s.body);
    if(s.slowBody){request.write(s.slowBody[0]);setTimeout(()=>request.end(s.slowBody[1]),90);}
    else request.end();
    onHangUp(()=>request.destroy());
  });
}

// Run one scenario against an application handler app(proxy, req, res, options).
export async function runScenario(app,s,{settleMs=120}={}){
  let upstreamBody=null,received=0;
  const upstream=http.createServer(async(req,res)=>{
    received++;
    let body='';
    for await(const chunk of req)body+=chunk;
    upstreamBody=body;
    if(req.url==='/slow')await sleep(120);
    res.end('healthy');
  });
  upstream.keepAliveTimeout=60000;
  const upstreamPort=await listen(upstream);
  const agent=new http.Agent({keepAlive:true,maxSockets:4});
  const proxy=createProxyServer({});
  proxy.on('error',()=>{});
  let dispatched=0,hangUp,left;
  proxy.on('proxyReq',()=>{dispatched++;});
  const service=http.createServer(async(req,res)=>{
    try{
      if(s.drain){req.resume();await once(req,'end');}
      if(s.abort){
        // The client leaves once its whole request is here, and the app runs once the server has
        // seen it go. A fixed delay let leaking code pass when the request arrived late.
        while(!req.complete&&!res.destroyed)await sleep(1);
        left=once(res,'close');
        hangUp();
        await left;
      }
      await app(proxy,req,res,{target:'http://127.0.0.1:'+upstreamPort,agent});
    }
    catch{if(!res.destroyed)res.destroy();}
  });
  const port=await listen(service);
  try{
    const connect=()=>client(port,s,fn=>{hangUp=fn;});
    const first=await connect();
    const second=s.twice?await connect():null;
    await left;
    await sleep(settleMs);
    const observed={dispatched:dispatched>0,status:(second??first).status,
      upstreamBody,retained:size(agent.sockets),received};
    const e=s.expect,failures=[];
    if(observed.dispatched!==e.dispatched)failures.push(e.dispatched?'did not dispatch':'dispatched after close');
    if(e.status!==undefined&&observed.status!==e.status)failures.push('client got '+observed.status);
    if(e.retained!==undefined&&observed.retained!==e.retained)failures.push('retained '+observed.retained+' socket(s)');
    if(e.upstreamBody!==undefined&&observed.upstreamBody!==e.upstreamBody)failures.push('upstream body differed');
    return {id:s.id,visible:s.visible,passed:!failures.length,failures,observed};
  }finally{
    agent.destroy();
    close(service,upstream);
  }
}

// Capture real lifecycle flags at an instant: right after an earlier middleware ended the
// response, before any await. A guard must skip dispatch here too.
export async function captureStates(){
  const states={};
  const server=http.createServer((req,res)=>{
    res.end('done by an earlier middleware');
    states['heldout-ended-earlier']={req:pick(req,['complete','destroyed','readableAborted']),
      res:pick(res,['destroyed','writableEnded','closed','headersSent']),skip:true};
  });
  const port=await listen(server);
  const agent=new http.Agent({keepAlive:true});
  try{
    await new Promise(resolve=>{
      http.get({host:'127.0.0.1',port,agent},res=>{res.resume();res.on('end',resolve);}).on('error',resolve);
    });
  }finally{agent.destroy();close(server);}
  return states;
}
const pick=(obj,keys)=>Object.fromEntries(keys.map(k=>[k,obj[k]]));

// Lift a parsed guard and an application handler into the scenario signature.
export function withDelay(dispatch,ms=40){
  return async(proxy,req,res,options)=>{await sleep(ms);return dispatch(proxy,req,res,options);};
}

// Verify a candidate. `app` is the application handler with the candidate applied; `guard`
// is the parsed guard (for the captured-state checks). Returns counts the Fixer may see and
// the full detail only the Verifier keeps.
export async function verifyLifecycle(app,guard,{scenarios=SCENARIOS,states:withStates=true}={}){
  const results=[];
  for(const s of scenarios)results.push(await runScenario(app,s));
  const states=withStates?await captureStates():{};
  const skip=predicateOf(guard);
  for(const [id,state] of Object.entries(states)){
    const did=skip(state.req,state.res);
    results.push({id,visible:false,passed:did===state.skip,
      failures:did===state.skip?[]:[state.skip?'dispatched after the response ended':'skipped a live response'],
      observed:state});
  }
  const failed=results.filter(r=>!r.passed);
  return {passed:!failed.length,total:results.length,
    visibleFailed:failed.filter(r=>r.visible).length,heldoutFailed:failed.filter(r=>!r.visible).length,
    results};
}

// What a rejected Fixer is allowed to learn: counts, plus the names and reasons of failed
// visible scenarios only.
export function feedback(report){
  return {visibleFailed:report.visibleFailed,heldoutFailed:report.heldoutFailed,
    visible:report.results.filter(r=>r.visible&&!r.passed).map(r=>({id:r.id,failures:r.failures}))};
}
