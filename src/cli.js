import {compileGuard,diagnose,propose} from './repair.js';
import {binary} from './binaries.js';
import {execFileSync} from 'node:child_process';
import {FileWorkflowRunStore, workflowRunStoreToolJournal, AgentWorkflowRunner, OmegaRuntime, ProviderRegistry, ToolRegistry,
  defineWorkflow, inputStep, outputStep, tool, toolStep} from '@future-agi/omega-core';
import {mkdirSync, existsSync, readFileSync, writeFileSync, renameSync, appendFileSync} from 'node:fs';
import {join} from 'node:path';
import {report} from './report.js';
import {trial, verdict} from './lab.js';

const id = process.argv[2] ?? 'shift-' + Date.now();
if (!/^[a-z0-9_-]{1,64}$/i.test(id)) throw Error('Expected a simple run name');
const dir = join('runs', id);
mkdirSync(dir,{recursive:true});
const read = name => JSON.parse(readFileSync(join(dir,name),'utf8'));
function save(name,value) {
  const path = join(dir,name);
  writeFileSync(path+'.tmp',JSON.stringify(value,null,2),{flush:true});
  renameSync(path+'.tmp',path);
}
function log(stage,detail) {
  const event = {time:new Date().toISOString(),id,stage,detail};
  appendFileSync(join(dir,'trace.jsonl'),JSON.stringify(event)+'\n');
  console.log(event.time,stage,detail);
}
const profile = process.argv[3] ?? 'replay';
if (!['replay','soak','smoke','live'].includes(profile)) throw Error('Unknown profile');
if (existsSync(join(dir,'profile.json')) && read('profile.json') !== profile) throw Error('Run profile changed');
save('profile.json',profile);
const git = (...args)=>execFileSync(binary('git'),args,{encoding:'utf8'}).trim();
const revision = git('status','--porcelain') ? null : git('rev-parse','HEAD');
if (existsSync(join(dir,'revision.json')) && read('revision.json') !== revision) throw Error('Checkout changed. Use a fresh run name.');
save('revision.json',revision);
const cases = ['baseline','larger','guard','alternate'];
const live = profile === 'live';
const supplied=process.argv[4];
if(supplied) compileGuard(supplied);
if(existsSync(join(dir,'candidate.json')) && read('candidate.json')!==(supplied??null)) throw Error('Candidate changed');
save('candidate.json',supplied??null);
const steps = live ? ['baseline','larger','investigator','fixer','guard','alternate'] : cases;
const tools = new ToolRegistry();
if (live) {
  for (const role of ['investigator','fixer']) {
    tools.register(tool({
      name:role,description:'Tirion '+role,inputSchema:{},
      execute:async()=>{
        const file=role+'.json';
        if(existsSync(join(dir,file))) return read(file);
        log(role,'Tirion started');
        const result=role==='investigator'
          ? await diagnose(read('baseline.json'),read('larger.json'))
          : await propose(read('investigator.json'));
        save(file,result);
        log(role,'Tirion completed');
        return result;
      }
    }));
  }
}
for (const stage of cases) {
  tools.register(tool({
    name:stage, description:'Measure '+stage+' with an isolated loopback proxy',
    annotations:{idempotent:true}, inputSchema:{}, execute:async () => {
      const file = stage+'.json';
      if (existsSync(join(dir,file))) return read(file);
      log(stage,'started');
      const result = await trial(stage === 'alternate' ? 'guard' : stage, stage === 'alternate',live ? 'replay' : profile,
        sample=>appendFileSync(join(dir,'samples.jsonl'),JSON.stringify({stage,pid:process.pid,...sample})+'\n'),
        (live || supplied) && ['guard','alternate'].includes(stage) ? compileGuard(supplied ?? read('fixer.json').source) : undefined);
      result.verdict = verdict(result);
      save(file,result);
      log(stage,result.verdict+' / busy '+result.residual);
      return result;
    }
  }));
}
const workflow = defineWorkflow({
  id:'slow-burn',name:'Socket retention check',
  steps:[inputStep(),...steps.map(name=>toolStep(name,name,{arguments:{}})),
    outputStep('final',{inputFrom:'nodes.alternate.content'})]
}).workflow;
const runner = new AgentWorkflowRunner({
  journal:workflowRunStoreToolJournal(new FileWorkflowRunStore(join(dir,"omega.json")),id),
  runtime:new OmegaRuntime({tools,providers:new ProviderRegistry()}),agents:[],
  onEvent(event) {
    if (event.kind==='workflow.checkpointed') save('checkpoint.json',event.checkpoint);
  }
});
const checkpoint = existsSync(join(dir,'checkpoint.json')) && read('checkpoint.json');
if (!steps.every(stage=>existsSync(join(dir,stage+'.json')))) {
  log('omega',checkpoint ? 'resume' : 'start');
  const run = checkpoint
    ? await runner.resume(workflow,{input:checkpoint.state.input},{checkpoint})
    : await runner.run(workflow,{input:{id}});
  if (!steps.every(stage=>existsSync(join(dir,stage+'.json')))) throw Error('Workflow incomplete: '+run.status+' . Review trace.jsonl and restart with a new run name if a model turn failed.');
}
const results = cases.map(stage=>read(stage+'.json'));
const [base,larger,guard,alternate] = results;
const confirmed = base.normal==='timeout' && base.direct==='ok' && base.warm==='ok' &&
  base.residual===4 && larger.normal==='ok' && larger.residual===4 &&
  guard.verdict==='PASS' && alternate.verdict==='PASS';
const repair=live ? {...read('investigator.json'),...read('fixer.json')} : supplied ? {source:supplied,diagnosis:'Endurance replay of the shift candidate.'} : undefined;
save('summary.json',{id,profile,confirmed,results,repair,revision:git('status','--porcelain') || revision!==git('rev-parse','HEAD') ? null : revision});
log('summary',confirmed ? 'Regression reproduced. Guard passed both timings.' : 'Inconclusive');
report(dir);
console.log(join(dir,'morning.html'));
if (!confirmed) process.exitCode=1;
