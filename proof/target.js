// Disposable loopback fixture. No remote hosts or arbitrary ports are accepted.
import http from 'node:http';
import {once} from 'node:events';
import {setTimeout as sleep} from 'node:timers/promises';
import {createProxyServer} from 'httpxy';
import {forward} from '../fixtures/forward.js';
import {parseGuard,guarded} from './grammar.js';
import {plan} from './store.js';
import {meter} from './metrics.js';

const [profile,source]=process.argv.slice(2);
const slots=plan.profiles[profile].slots;
// The candidate is the parsed guard tree in front of the frozen dispatch, which is exactly
// what the inserted line does. Model text is never evaluated.
const dispatch=source?guarded(parseGuard(source),forward):forward;
const metrics=meter();
const agent=new http.Agent({keepAlive:true,maxSockets:slots});
const proxy=createProxyServer({});
const size=pool=>Object.values(pool).reduce((a,b)=>a+b.length,0);
const listen=async server=>{
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  return 'http://127.0.0.1:'+server.address().port;
};
let late=0,received=0,peak=0,waited=0,missed=0;
const upstream=http.createServer(async(req,res)=>{
  if(req.url==='/end')received++;
  if(req.url==='/slow')await sleep(60);
  res.end('healthy');
});
// Laboratory upstream only. The retained-connection fixture has a finite
// idle lifetime beyond an arm. All three arms use the same policy.
upstream.keepAliveTimeout = profile==='mini' ? 60000 : 3*60*60*1000;
const target=await listen(upstream);
const service=http.createServer(async(req,res)=>{
  try{
    if(req.url==='/end'){

      process.send({type:'arrived'});
      await sleep(35);
      // A cancel cycle models a client that leaves while this middleware is still running.
      // On a loaded machine the disconnect can take longer than 35 ms to arrive, and the
      // request would then be dispatched before the client left, which is a different
      // scenario. Keep the middleware running until the disconnect lands, within a bound,
      // so every arm and every machine sees the same precondition. The candidate guard only
      // ever reads the lifecycle fields, never this header.
      if(req.headers['x-slow-burn-cancel']==='1'&&!res.destroyed){
        waited++;
        const closed=await new Promise(done=>{
          const timer=setTimeout(()=>{res.off('close',left);done(false);},2000);
          function left(){clearTimeout(timer);done(true);}
          res.once('close',left);
        });
        if(!closed)missed++;
      }
    }
    if(res.destroyed)late++;
    const pending=dispatch(proxy,req,res,{target,agent});
    peak=Math.max(peak,size(agent.requests));
    await pending;
  }catch{res.destroy();}
});
const local=await listen(service);
process.on('disconnect',()=>process.exit(0));
process.on('message',async msg=>{
  if(msg.type!=='sample')return;
  const resources=await metrics(msg.files);
  process.send({type:'stats',resources,late,received,peak,waited,missed,busy:size(agent.sockets),
    free:size(agent.freeSockets),queued:size(agent.requests)});
  peak=0;
});
process.send({type:'ready',local,target});
