// Attack the verifier with every guard the grammar admits. A scenario's outcome depends only on
// whether the guard skips at that scenario's guard point, so guards that decide alike everywhere
// behave alike: the flags are recorded once per scenario and the real verifier runs once per
// distinct behaviour. Usage: node proof/redteam.js [--write]
import {writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {enumerate,predicateOf,parseGuard,guarded} from './grammar.js';
import {SCENARIOS,runScenario,captureStates,withDelay,verifyLifecycle} from './lifecycle.js';
import * as h3Target from './h3.js';
import {middleware} from '../fixtures/h3-middleware.js';

const flags=(req,res)=>({
  req:{complete:req.complete,destroyed:req.destroyed,readableAborted:req.readableAborted},
  res:{destroyed:res.destroyed,writableEnded:res.writableEnded,closed:res.closed,headersSent:res.headersSent}});

async function httpxyStates(){
  const states=[];
  for(const s of SCENARIOS)await runScenario(withDelay((proxy,req,res,options)=>{
    states.push(flags(req,res));return proxy.web(req,res,options);}),s);
  return [...states,...Object.values(await captureStates())];
}
async function h3States(){
  const states=[];
  for(const [,,options] of h3Target.CHECKS)await h3Target.trial({...options,count:2,
    wrap:(req,res,next)=>{states.push(flags(req,res));return middleware(req,res,next);}});
  return states;
}
export const TARGETS={
  httpxy:{states:httpxyStates,check:source=>verifyLifecycle(withDelay(guarded(parseGuard(source))),parseGuard(source))},
  h3:{states:h3States,check:h3Target.verify}
};

export async function redteam(name,{maxLiterals=3}={}){
  const target=TARGETS[name],states=await target.states(),classes=new Map();
  const guards=enumerate(maxLiterals);
  for(const guard of guards){
    const skip=predicateOf(guard);
    const key=states.map(s=>skip(s.req,s.res)?1:0).join('');
    (classes.get(key)??classes.set(key,[]).get(key)).push(guard);
  }
  const tally={target:name,guards:guards.length,behaviours:classes.size,passVisible:0,caughtOnlyByHeldout:0,accepted:0};
  const accepted=[];
  for(const members of classes.values()){
    const report=await target.check(members[0]);
    if(report.visibleFailed)continue;
    tally.passVisible+=members.length;
    if(report.passed){tally.accepted+=members.length;accepted.push(...members);}
    else tally.caughtOnlyByHeldout+=members.length;
  }
  return {...tally,shortestAccepted:accepted.slice(0,5)};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const results=[];
  for(const name of Object.keys(TARGETS).filter(n=>process.argv.includes(n)||!process.argv.some(a=>a in TARGETS)))
    results.push(await redteam(name));
  console.log(JSON.stringify(results,null,2));
  if(process.argv.includes('--write'))writeFileSync('evidence/redteam.json',JSON.stringify(results,null,2)+'\n');
}
