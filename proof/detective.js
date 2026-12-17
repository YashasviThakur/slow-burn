// The Detective's evidence model. Deterministic code scores every hypothesis against the
// measurements; a model may rank them too, and the Detective decides whether the evidence is
// strong enough to authorise a repair. Nothing here knows the expected answer: an outcome
// follows only from the measured series.
import {plan} from './store.js';

export const HYPOTHESES=['dispatch','capacity','upstream','none','unknown'];

const growth=arm=>arm.slope>=plan.minimumSlope&&arm.r2>=plan.minimumR2;
const flat=arm=>!arm.busy.some(Boolean)&&!arm.queue.some(Boolean)&&!arm.normalErrors&&!arm.late;

// Each test is one measured fact and the hypotheses it supports or contradicts.
export function score(evidence){
  const {control,original}=evidence;
  const facts=[
    {fact:'direct upstream probes '+(original.directHealthy&&control.directHealthy?'healthy':'failing'),
      supports:original.directHealthy&&control.directHealthy?[]:['upstream'],
      contradicts:original.directHealthy&&control.directHealthy?['upstream']:['dispatch','capacity','none']},
    {fact:'control arm '+(flat(control)?'flat':'not flat'),
      supports:flat(control)?[]:['capacity','upstream'],
      contradicts:flat(control)?['capacity']:['dispatch','none']},
    {fact:'dispatches after client close in original: '+original.late,
      supports:original.late>0?['dispatch']:[],contradicts:original.late>0?['none']:['dispatch']},
    {fact:'busy-slot growth in original: slope '+original.slope.toFixed(2)+', R² '+original.r2.toFixed(2),
      supports:growth(original)?['dispatch']:[],contradicts:growth(original)?['none']:['dispatch']},
    {fact:'normal-request failures in original: '+original.normalErrors,
      supports:original.normalErrors?[]:['none'],contradicts:original.normalErrors?['none']:[]}
  ];
  const scores=Object.fromEntries(HYPOTHESES.filter(h=>h!=='unknown').map(h=>[h,{
    supporting:facts.filter(f=>f.supports.includes(h)).map(f=>f.fact),
    contradicting:facts.filter(f=>f.contradicts.includes(h)).map(f=>f.fact)}]));
  // A hypothesis is consistent when no measured fact contradicts it and at least one supports it.
  const consistent=Object.keys(scores).filter(h=>!scores[h].contradicting.length&&scores[h].supporting.length);
  const leading=consistent.length===1?consistent[0]:'unknown';
  return {leading,consistent,scores,facts:facts.map(f=>f.fact)};
}

// The model's answer, checked. A rank the measurements contradict is refused, not obeyed.
export function checkRank(text){
  let value;
  try{value=JSON.parse(text);}catch{throw Error('Rank must be JSON');}
  const keys=['confidence','evidence','ranking'];
  if(!value||typeof value!=='object'||Object.keys(value).sort((x,y)=>x.localeCompare(y)).join()!==keys.join())throw Error('Rank must be {ranking,evidence,confidence}');
  if(!Array.isArray(value.ranking)||!value.ranking.length||value.ranking.length>HYPOTHESES.length||
    !value.ranking.every(h=>HYPOTHESES.includes(h))||new Set(value.ranking).size!==value.ranking.length)
    throw Error('Ranking must list distinct hypotheses');
  if(!Array.isArray(value.evidence)||value.evidence.length>6||!value.evidence.every(e=>typeof e==='string'&&e.length<=200))
    throw Error('Evidence must be up to six short strings');
  if(!['high','medium','low'].includes(value.confidence))throw Error('Confidence must be high, medium or low');
  return value;
}

// The decision the Detective owns: authorise a repair, or abstain.
// - With a model rank: repair only when the model's leading cause is the one hypothesis the
//   measurements leave standing and the model is not unsure. Disagreement is an abstention.
// - Without one (offline, or the model failed): repair only on a single consistent
//   hypothesis, and say that the rank came from measurements alone.
export function decide(evidence,rank=null,origin='deterministic'){
  const s=score(evidence);
  const model=rank?{leading:rank.ranking[0],ranking:rank.ranking,confidence:rank.confidence,
    evidence:rank.evidence,agreed:rank.ranking[0]===s.leading}:null;
  let hypothesis=s.leading,confidence=s.leading==='unknown'?'uncertain':'high';
  if(model){
    if(!model.agreed){hypothesis='unknown';confidence='contested';}
    else if(model.confidence==='low')confidence='uncertain';
  }
  const decision=hypothesis==='dispatch'&&confidence==='high'?'repair':'abstain';
  const chosen=s.scores[hypothesis]??{supporting:[],contradicting:[]};
  return {schema:3,origin,hypothesis,confidence,decision,
    supporting:chosen.supporting,contradicting:chosen.contradicting.length?chosen.contradicting:
      Object.entries(s.scores).filter(([h])=>h!==hypothesis).flatMap(([h,v])=>v.contradicting.map(c=>h+': '+c)).slice(0,4),
    alternatives:HYPOTHESES.filter(h=>h!==hypothesis),consistent:s.consistent,facts:s.facts,model};
}

export function rankPrompt(evidence){
  return 'You are the Detective in an overnight reliability investigation of a Node.js HTTP proxy service. '+
    'Two arms ran the same fixed traffic schedule in separate processes against a healthy local upstream. '+
    'In the control arm, trigger clients completed their requests. In the original arm, trigger clients disconnected '+
    'while the service was still handling their request. Rank these causes of the original arm\'s behaviour, most likely first: '+
    'dispatch (work is sent upstream for a response that can no longer be written, and its pooled socket is not returned), '+
    'capacity (the pool is too small for healthy load), upstream (the upstream service is failing), '+
    'none (no fault), unknown (none of these fits). Use only the measurements below. No tools, no Markdown. '+
    'Output only JSON {"ranking":[...],"evidence":["short measured fact", ...],"confidence":"high|medium|low"}. '+
    'Measurements: '+JSON.stringify(evidence);
}
