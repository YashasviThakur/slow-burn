// Read-only SonarQube Cloud adapter. Fail closed on stale or incomplete analysis.
export async function gate(project, revision, request) {
  if (!project || !/^[0-9a-f]{40}$/.test(revision)) throw Error('Missing project or full commit SHA');
  const recent = await request('project_analyses/search',{project,ps:'1'});
  const analysis = recent.analyses?.[0];
  if (!analysis?.key || analysis.revision !== revision) return {ok:false,reason:'No current analysis for this commit'};
  const response = await request('qualitygates/project_status',{analysisId:analysis.key});
  const status = response.projectStatus?.status ?? 'UNKNOWN';
  return {ok:status==='OK',analysisId:analysis.key,status,revision};
}

export async function cloud(path,params) {
  if (!process.env.SONAR_TOKEN) throw Error('SONAR_TOKEN missing');
  const response = await fetch('https://sonarcloud.io/api/'+path+'?'+new URLSearchParams(params),{
    headers:{Authorization:'Bearer '+process.env.SONAR_TOKEN},
    redirect:'error',signal:AbortSignal.timeout(15000)
  });
  if (!response.ok) throw Error('SonarQube Cloud HTTP '+response.status);
  return response.json();
}
