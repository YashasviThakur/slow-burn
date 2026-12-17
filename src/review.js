import {binary} from './binaries.js';
import {githubGate} from './checks.js';
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {gate,cloud} from './gate.js';
import {report} from './report.js';

const id=process.argv[2];
if (!id || !/^[a-z0-9_-]{1,64}$/i.test(id)) throw Error('Provide the replay name');
const dir=join('runs',id);
const summary=JSON.parse(readFileSync(join(dir,'summary.json'),'utf8'));
const git=(...args)=>execFileSync(binary('git'),args,{encoding:'utf8'}).trim();
const revision=git('rev-parse','HEAD');
let result={ok:false,reason:'Local proof missing, stale or dirty'};
if(summary.confirmed && summary.revision===revision && !git('status','--porcelain')){
  try {
    result=process.env.SONAR_TOKEN ? await gate(process.env.SONAR_PROJECT_KEY ?? 'YashasviThakur_slow-burn',revision,cloud) : githubGate(revision);
  } catch(error) {
    result={ok:false,reason:error.message};
  }
}
writeFileSync(join(dir,'review.json'),JSON.stringify(result,null,2));
report(dir,result);
console.log(result.ok?'Ready for human review':'HOLD',result);
if(!result.ok) process.exitCode=1;
