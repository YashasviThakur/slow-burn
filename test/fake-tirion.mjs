#!/usr/bin/env node
// A stand-in for the Tirion CLI, used only by tests. It answers in Tirion's result-json shape
// and records what it was given, so a test can check what each agent saw.
import {appendFileSync} from 'node:fs';
const args=process.argv.slice(2);
const prompt=args[args.indexOf('--prompt')+1]??'';
const mode=process.env.FAKE_TIRION_MODE??'learns';
const detective=prompt.includes('You are the Detective');
const retry=prompt.includes('rejected earlier candidates');
const leakCase={req:{complete:true,destroyed:true,readableAborted:true},
  res:{destroyed:true,writableEnded:false,closed:true,headersSent:false},forward:false};
// Failure modes: 'unavailable' exits like a provider outage or a dropped network, 'hang' never
// answers (so only a timeout or the supervisor can stop it).
if(mode==='unavailable'){process.stderr.write('provider unreachable');process.exit(75);}
if(mode==='hang')await new Promise(resolve=>setTimeout(resolve,600000));
let text;
if(mode==='garbage')text='I think you should add a guard.';
else if(detective)text=JSON.stringify(mode==='abstains'?
  {ranking:['capacity','dispatch'],evidence:['pool may be small'],confidence:'medium'}:
  {ranking:['dispatch','capacity'],evidence:['late dispatches with a flat control'],confidence:'high'});
else if(mode==='fixer-abstains')text=JSON.stringify({abstain:true,reason:'not sure the guard is safe'});
else text=JSON.stringify(retry?
  {line:3,guard:'if (res.closed || res.writableEnded) return;',case:leakCase,rationale:'also skip ended responses',confidence:'high'}:
  {line:3,guard:'if (res.destroyed) return;',case:leakCase,rationale:'skip closed responses',confidence:'medium'});
if(process.env.FAKE_TIRION_LOG)appendFileSync(process.env.FAKE_TIRION_LOG,JSON.stringify({
  role:detective?'detective':'fixer',retry,
  secrets:['SONAR_TOKEN','GH_TOKEN','GITHUB_TOKEN'].filter(k=>process.env[k]),
  sawScenarioNames:/heldout-|ended-earlier|slow-body|keepalive-reuse|slow-upstream|post-abort/.test(prompt),
  sawCauseHint:/ServerResponse may close before dispatch|A completed request can still need its response/.test(prompt)
})+'\n');
process.stdout.write(JSON.stringify({outcome:{status:'completed'},final_text:text,effective_model:'fake-model',
  usage:{session:{estimated_usd_micros:1000}}}));
