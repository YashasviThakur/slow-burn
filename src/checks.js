import {binary} from './binaries.js';
import {execFileSync} from 'node:child_process';

const project = 'YashasviThakur_slow-burn';
const repository = 'YashasviThakur/slow-burn';

export function evaluateChecks(checks, revision) {
  const current = checks.filter(check =>
    check.app?.id === 12526 && check.app.slug === 'sonarqubecloud' &&
    check.name === 'SonarCloud Code Analysis' && check.head_sha === revision
  ).sort((a,b)=>b.id-a.id)[0];
  if (!current) return {ok:false, reason:'No SonarQube check for this commit'};
  const url = new URL(current.details_url || 'about:blank');
  if (url.origin !== 'https://sonarcloud.io' || url.searchParams.get('id') !== project ||
      url.searchParams.get('branch') !== 'main') {
    return {ok:false,reason:'Unexpected Sonar project or branch'};
  }
  const status = current.conclusion ?? current.status;
  const title = current.output?.title ?? '';
  const ok = current.status === 'completed' && status === 'success' &&
    /quality gate (?:has )?passed/i.test(title);
  return {ok,revision,status,source:'GitHub Checks',url:url.href,
    reason:ok ? undefined : title || status || 'No verdict'};
}

export function githubGate(revision) {
  if (!/^[a-f0-9]{40}$/.test(revision)) throw Error('Invalid revision');
  const response = execFileSync(binary('gh'),['api','repos/'+repository+'/commits/'+revision+
    '/check-runs?app_id=12526&filter=latest'],{encoding:'utf8',timeout:20000});
  return evaluateChecks(JSON.parse(response).check_runs,revision);
}
