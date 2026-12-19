import {samples} from './fix.js';
import {plan,hash} from './store.js';
import {watch} from './watch.js';

// Detective policy runs on published heartbeats. No model calls in a timed arm.
// An extension grants another observation interval within the fixed arm only.
export function decideHour(phase,rows,profile,final){
  const stats=watch(rows,profile);
  const stop=reason=>({action:'stop',reason});
  if(!stats.upstream)return stop('direct probe unhealthy');
  if(phase!=='before'){
    if(rows.some(r=>r.busy||r.errors||r.queued||r.peak))return stop('non-flat '+phase);
    if(final&&phase==='after')return stop('comparison complete');
    return {action:'continue',reason:'flat '+phase};
  }
  if(final)return stats.leak?{action:'escalate',reason:'complete leak signature'}:stop('inconclusive original');
  if(stats.slope<plan.minimumSlope||stats.r2<plan.minimumR2)
    return {action:'extend',reason:'trend uncertain, observe to next checkpoint'};
  return {action:'continue',reason:'growth, awaiting saturation'};
}

export function observe(db,profile){
  const dry=profile==='mini';
  const interval=dry?4:3600000/plan.profiles.night.interval;
  const mode=dry?'dry-run':'live';
  let reviewAt=0;
  return {...db,save(name,value){
    db.save(name,value);
    if(name!=='heartbeat.json')return;
    const {phase,completed,count,segment}=value;
    const offset=['control','before','after'].indexOf(phase)*count;
    const tick=offset+completed;
    const final=completed===count;
    if(!final&&tick%interval!==0&&tick!==reviewAt)return;
    const rows=samples(db,value);
    const decision=decideHour(phase,rows,profile,final);
    // An uncertain trend gets an extra half-hour review before the next hourly tick.
    reviewAt=decision.action==='extend'?tick+interval/2:0;
    const record={mode,role:'Detective',policy:'deterministic',phase,segment,completed,
      hour:tick/interval,at:value.at,rowsSha256:hash(JSON.stringify(rows)),...decision};
    db.save('decision-'+segment+'-'+completed+'.json',record);
    db.event('detective',JSON.stringify(record));
    if(decision.action==='stop'&&decision.reason!=='comparison complete')
      throw Error('Detective stopped segment: '+decision.reason);
  }};
}
