import http from 'node:http';
import {fork} from 'node:child_process';
import {setTimeout as sleep} from 'node:timers/promises';
import {once} from 'node:events';
import {appendFileSync} from 'node:fs';
import {plan} from './store.js';
import {limits,meter,percentile} from './metrics.js';
import {watch,unsettled} from './watch.js';

function receive(child,type){
  return new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>finish(null),12000);
    const exit=()=>finish(null);
    const listen=msg=>{if(msg.type===type)finish(msg);};
    function finish(msg){
      clearTimeout(timer);
      child.off('message',listen);
      child.off('exit',exit);
      if(msg)resolve(msg);
      else reject(Error('Target unavailable: '+type));
    }
    child.once('exit',exit);
    child.on('message',listen);
  });
}
function probe(url,child){
  const start=performance.now();
  return new Promise(resolve=>{
    let cancelled=false;
    const finish=status=>{
      clearTimeout(timer);
      resolve({status,ms:+(performance.now()-start).toFixed(2)});
    };
    const request=http.get(url,{agent:false,headers:{connection:'keep-alive',...(child?{'x-slow-burn-cancel':'1'}:{})}},res=>{
      let body='';
      res.on('data',chunk=>{body+=chunk;});
      res.on('end',()=>finish(res.statusCode===200&&body==='healthy'?'ok':'invalid'));
      res.on('error',()=>finish('error'));
    });
    const timer=setTimeout(()=>{finish('timeout');request.destroy();},450);
    request.on('error',()=>finish(cancelled?'cancelled':'error'));
    if(child)receive(child,'arrived').then(()=>{
      cancelled=true;
      request.destroy();
    },()=>finish('target lost'));
  });
}
export function schedule(i){
  // Stateless deterministic index. All three arms see the same normal route sequence.
  return (Math.imul(plan.seed+i,2654435761)>>>0)%plan.normalPerCycle;
}
async function cycle(child,urls,i,phase,profile,metrics){
  const {slots,warmup,interval}=plan.profiles[profile];
  const start=performance.now();
  const index=i-warmup;
  const cancel=index>=0 && index<slots && phase!=='control';
  const results=[];
  if(index<slots){
    const trigger=await probe(urls.local+'/end',cancel?child:null);
    if(trigger.status!==(cancel?'cancelled':'ok'))throw Error('Unexpected trigger outcome '+trigger.status);
  }
  await sleep(90);
  const batch=index>=slots?index-slots+1:1;
  for(let j=0;j<plan.normalPerCycle;j++){
    if(profile==='night')await sleep(Math.max(0,start+1000+5000*j-performance.now()));
    const url=urls.local+(schedule(i)===j?'/slow':'/');
    results.push(...await Promise.all(Array.from({length:batch},()=>probe(url))));
  }
  const direct=await probe(urls.target);
  if(direct.status!=='ok')throw Error('Direct upstream failed, comparison invalid');
  await sleep(55);
  const files=i===0||i===warmup+slots+plan.postCap-1||i%10===0;
  const response=receive(child,'stats');
  child.send({type:'sample',files});
  const stats=await response;
  if(stats.missed)throw Error('A cancellation never reached the target, comparison invalid');
  const generator=await metrics(files);
  const latency=results.map(r=>r.ms);
  const errors=results.filter(r=>r.status!=='ok').length;
  const failures={};
  for(const r of results)if(r.status!=='ok')failures[r.status]=(failures[r.status]??0)+1;
  const elapsed=performance.now()-start;
  if(profile==='night' && elapsed>interval+5000)throw Error('Clock gap: discard interrupted segment');
  return {...stats,generator,i,phase,warmup:index<0,cancel,batch,
    at:new Date().toISOString(),monotonicMs:Math.round(start),elapsedMs:Math.round(elapsed),
    direct:direct.status,errors,failures,errorRate:errors/results.length,
    throughput:(results.length-errors)*1000/Math.max(elapsed,interval),
    latency,p50:percentile(latency,.5),p95:percentile(latency,.95),p99:percentile(latency,.99)};
}

export async function measure(db,phase,profile,source=''){
  const config=plan.profiles[profile];
  const os=limits();
  if(os.soft && os.soft<config.slots*2+128)throw Error('Insufficient file descriptor limit');
  const segment=Date.now();
  const file=phase+'-'+segment+'.jsonl';
  const child=fork(new URL('./target.js',import.meta.url),[profile,source],
    {execArgv:['--expose-gc'],stdio:['ignore','ignore','inherit','ipc']});
  const metrics=meter();
  const rows=[];
  // Every segment is listed with its state. A segment left 'open' by a crash is marked
  // 'interrupted' when the next one starts, and only a 'complete' segment is ever analysed.
  const segments=(db.has('segments.json')?db.read('segments.json'):[])
    .map(s=>s.status==='open'?{...s,status:'interrupted'}:s);
  const mark=(status,extra={})=>{
    const list=segments.filter(s=>s.file!==file);
    list.push({phase,segment,file,status,at:new Date().toISOString(),rows:rows.length,...extra});
    segments.splice(0,segments.length,...list);
    db.save('segments.json',segments);
  };
  mark('open');
  try{
    const urls=await receive(child,'ready');
    const count=config.warmup+config.slots+plan.postCap;
    db.event(phase,'new segment '+segment);
    for(let i=0;i<count;i++){
      db.space();
      const row=await cycle(child,urls,i,phase,profile,metrics);
      if(profile==='night'&&rows.length && row.monotonicMs-rows.at(-1).monotonicMs>config.interval+5000)
        throw Error('Clock gap: discard interrupted segment');
      appendFileSync(db.file(file),JSON.stringify({...row,segment})+'\n',{flush:true});
      rows.push(row);
      db.save('heartbeat.json',{schema:2,segment,file,phase,completed:i+1,count,at:row.at});
      if(i<count-1)await sleep(Math.max(0,config.interval-row.elapsedMs));
    }
    const decision=watch(rows,profile);
    mark('complete');
    const breaks=unsettled(rows);
    db.event(phase,JSON.stringify(decision)+(breaks.length?' unsettled '+JSON.stringify(breaks):''));
    return {file,segment,os,decision,breaks};
  }catch(error){
    mark('abandoned',{reason:String(error.message??error).slice(0,140)});
    throw error;
  }finally{
    if(child.exitCode===null && !child.signalCode){
      const exited=once(child,'exit');
      child.kill();
      await exited;
    }
  }
}
