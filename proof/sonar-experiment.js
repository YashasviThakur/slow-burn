// A controlled experiment on one question: do the reports Slow Burn imports (the Scout ESLint
// report and the measured SB001 issue) change the quality gate of a SonarQube Cloud project?
//
// It runs only against a separate CI-analysis project (SONAR_CI_PROJECT), never the main
// project with automatic analysis, and only from .github/workflows/sonar-experiment.yml.
//
//   node proof/sonar-experiment.js prepare <arm> [runId]   write that arm's two report files
//   node proof/sonar-experiment.js record <arm>            read the analysis back, write evidence
//
// Arms (one analysis each, in this order, on the same commit):
//   baseline   both reports empty
//   eslint     Scout warnings only, without deduplication, so the dispatch line is reported
//   sb001      the measured SB001 issue only
//   both       what a normal run imports: SB001 plus Scout, deduplicated
//
// The token is read from SONAR_TOKEN and sent only in the Authorization header to
// https://sonarcloud.io. It is never printed or written.
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {root} from './store.js';
import {sonarExports} from './sonar.js';

export const ARMS=['baseline','eslint','sb001','both'];
export function reports(arm,{finding,scout,eslint}){
  if(!ARMS.includes(arm))throw Error('Unknown arm '+arm);
  const full=sonarExports({finding,scout,eslint});
  const raw=sonarExports({finding,scout,eslint,dedupe:false});
  const empty={rules:[],issues:[]};
  return {
    baseline:{external:empty,eslint:[]},
    eslint:{external:empty,eslint:raw.eslint},
    sb001:{external:full.external,eslint:[]},
    both:full
  }[arm];
}
export function prepare(arm,runId='sonar-ci'){
  const dir=join(root,'runs',runId);
  const read=name=>JSON.parse(readFileSync(join(dir,name),'utf8'));
  const control=read('control.json'),before=read('before.json');
  const finding=Boolean(control.decision?.flat&&before.decision?.leak);
  const out=join(root,'runs','sonar-experiment',arm);
  mkdirSync(out,{recursive:true});
  const r=reports(arm,{finding,scout:read('scout.json'),eslint:read('eslint.json')});
  writeFileSync(join(out,'external.json'),JSON.stringify(r.external,null,2)+'\n');
  writeFileSync(join(out,'eslint.json'),JSON.stringify(r.eslint,null,2)+'\n');
  return {arm,dir:out,finding,externalIssues:r.external.issues.length,
    eslintMessages:r.eslint.reduce((n,f)=>n+f.messages.length,0)};
}

async function api(path,token){
  const response=await fetch('https://sonarcloud.io/api/'+path,{headers:{Authorization:'Bearer '+token}});
  if(!response.ok)throw Error('SonarQube Cloud API '+path.split('?')[0]+' answered '+response.status);
  return response.json();
}
export async function record(arm,{project=process.env.SONAR_CI_PROJECT,token=process.env.SONAR_TOKEN,
  sha=process.env.GITHUB_SHA??null,call=api}={}){
  if(!project||!token)throw Error('Needs SONAR_CI_PROJECT and SONAR_TOKEN');
  if(project==='YashasviThakur_slow-burn')throw Error('The experiment never runs on the main project');
  const key=encodeURIComponent(project);
  const tasks=await call('ce/activity?component='+key+'&type=REPORT&ps=1',token);
  const task=tasks.tasks?.[0]??null;
  const gate=await call('qualitygates/project_status?projectKey='+key,token);
  const issues=await call('issues/search?componentKeys='+key+'&resolved=false&ps=1&facets=rules',token);
  const rules=Object.fromEntries((issues.facets?.find(f=>f.property==='rules')?.values??[])
    .filter(v=>/^external_/.test(v.val)).map(v=>[v.val,v.count]));
  const evidence={schema:1,arm,project,sha,at:new Date().toISOString(),
    analysis:task?{id:task.analysisId??null,status:task.status,submittedAt:task.submittedAt??null}:null,
    gate:{status:gate.projectStatus?.status??null,
      conditions:(gate.projectStatus?.conditions??[]).map(({metricKey,status,actualValue,errorThreshold})=>
        ({metricKey,status,actualValue,errorThreshold}))},
    openIssues:issues.total??issues.paging?.total??null,externalRules:rules};
  const dir=join(root,'runs','sonar-experiment',arm);
  mkdirSync(dir,{recursive:true});
  writeFileSync(join(dir,'record.json'),JSON.stringify(evidence,null,2)+'\n');
  return evidence;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [mode,arm,runId]=process.argv.slice(2);
  if(mode==='prepare')console.log(JSON.stringify(prepare(arm,runId)));
  else if(mode==='record')console.log(JSON.stringify(await record(arm)));
  else{console.error('Usage: node proof/sonar-experiment.js prepare|record <'+ARMS.join('|')+'> [runId]');process.exitCode=2;}
}
