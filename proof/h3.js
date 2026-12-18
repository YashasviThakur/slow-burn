// Second target: h3 1.15.11 runs a three-argument node middleware as a promise that settles when
// the middleware calls next, or when the response later emits 'close' or 'error'. If the client is
// already gone when the middleware runs and it returns without calling next, neither event fires
// again, so the request's promise never settles. Reproduced locally; not a reported upstream bug.
// The repair has a different shape from the proxy guard: `if (CONDITION) return next();`.
import http from 'node:http';
import {once} from 'node:events';
import {setTimeout as sleep} from 'node:timers/promises';
import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {basename} from 'node:path';
import * as h3 from 'h3';
import {middleware} from '../fixtures/h3-middleware.js';
import {parseGuard,predicateOf} from './grammar.js';

// The candidate is the parsed guard in front of the frozen middleware; model text never runs.
export function guardedMiddleware(source){
  if(!source)return middleware;
  const skip=predicateOf(parseGuard(source));
  return (req,res,next)=>skip(req,res)?next():middleware(req,res,next);
}
export function render(source){
  return parseGuard(source).canonical.replace(/return;$/,'return next();');
}

function send(port,{cancel,method='GET',body}){
  return new Promise(done=>{
    const request=http.request({host:'127.0.0.1',port,method,agent:false,
      headers:body?{'content-length':Buffer.byteLength(body)}:{}},res=>{res.resume();res.on('end',()=>done(res.statusCode));});
    const timer=setTimeout(()=>{done('timeout');request.destroy();},1500);
    request.on('error',()=>done('cancelled'));
    request.on('close',()=>clearTimeout(timer));
    if(cancel)cancel(()=>{request.destroy();done('cancelled');});
    request.end(body);
  });
}

// `count` requests through one server. Retention is the number of requests whose middleware
// promise is still unsettled after every client has finished.
export async function trial({source='',cancel=false,count=20,method='GET',body,drain=false,wrap=guardedMiddleware(source)}={}){
  let started=0,settled=0,cancelClient,startedRequest;
  const series=[],statuses=[];
  const step=h3.fromNodeMiddleware(wrap);
  const app=h3.createApp();
  app.use(h3.defineEventHandler(async event=>{
    if(drain)await h3.readRawBody(event);
    if(cancel){
      const closed=once(event.node.res,'close');
      cancelClient();
      await closed;
    }else await sleep(35);
    started++;
    const pending=step(event);
    startedRequest();
    try{await pending;}finally{settled++;}
  }));
  const server=http.createServer(h3.toNodeListener(app));
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  try{
    for(let i=0;i<count;i++){
      const startedPromise=new Promise(resolve=>{startedRequest=resolve;});
      statuses.push(await send(server.address().port,{cancel:cancel?fn=>{cancelClient=fn;}:null,method,body}));
      await startedPromise;
      await sleep(60);
      series.push(started-settled);
    }
  }finally{server.closeAllConnections();server.close();}
  return {count,started,settled,retained:started-settled,series,
    ok:statuses.filter(s=>s===200).length};
}

// Independent verification. The first two checks are the ones the Fixer is told about.
export const CHECKS=[
    // id, visible to the Fixer, how to drive it, what must hold
    ['visible-abort',true,{cancel:true,count:10},r=>r.started===10&&r.retained===0],
    ['visible-normal',true,{count:5},r=>r.ok===5&&r.retained===0],
    ['heldout-post-abort',false,{cancel:true,count:5,method:'POST',body:'hello'},r=>r.retained===0],
    ['heldout-post-normal',false,{count:5,method:'POST',body:'hello'},r=>r.ok===5&&r.retained===0],
    // A body parser ran first: the request stream is finished but the client is still waiting.
    ['heldout-body-read-earlier',false,{count:5,method:'POST',body:'hello',drain:true},r=>r.ok===5&&r.retained===0]
];
export async function verify(source){
  const results=[];
  for(const [id,visible,options,pass] of CHECKS){
    const observed=await trial({source,...options});
    results.push({id,visible,passed:pass(observed),failures:pass(observed)?[]:['retained '+observed.retained+', answered '+observed.ok],observed});
  }
  const failed=results.filter(r=>!r.passed);
  return {passed:!failed.length,total:results.length,visibleFailed:failed.filter(r=>r.visible).length,
    heldoutFailed:failed.filter(r=>!r.visible).length,results};
}

// Run by the Omega Verifier inside its scratch copy: node proof/h3.js <run id>
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  // A run id, never a path.
  const dir='runs/'+basename(process.argv[2])+'/';
  const staged=JSON.parse(readFileSync(dir+'staged.json','utf8'));
  const before=await trial({cancel:true,count:10});
  const lifecycle=await verify(staged.source);
  const passed=before.retained===10&&lifecycle.passed;
  writeFileSync(dir+'verification.json',JSON.stringify({passed,reproduced:before.retained,lifecycle}));
  process.exit(passed?0:1);
}
