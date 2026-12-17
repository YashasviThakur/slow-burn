// What a run hands to SonarQube Cloud. Both files are deterministic: the same evidence gives
// byte-identical output, so re-imports never churn issues, and no run-varying number (busy
// slots, queue depth, timestamps) is ever part of an issue's identity or message.
//
//   sonar-external.json  SB001, the measured finding, in Sonar's generic external issue format.
//                        It exists only when the three-arm measurement showed the leak.
//   sonar-eslint.json    the static Scout findings in ESLint's JSON format, limited to files the
//                        scanner analyses (node_modules is excluded by sonar.exclusions anyway).
//                        A Scout warning at the same location as SB001 is dropped by default,
//                        so one defect is reported once: by the measurement, not twice.
export const SB001={id:'SB001',name:'Resource retention in proxy middleware',
  description:'Upstream work is dispatched for a client that already disconnected, and the pooled socket stays busy. '+
    'Found by measuring busy sockets against a healthy control in the local regression fixture.',
  engineId:'slow-burn',cleanCodeAttribute:'LOGICAL',impacts:[{softwareQuality:'RELIABILITY',severity:'HIGH'}]};
export const SB001_MESSAGE='Work is dispatched upstream after the client disconnected, so the pooled socket stays busy. '+
  'Measured against a healthy control in the local regression fixture.';

export function sonarExports({finding,scout,eslint,dedupe=true}){
  const row=scout.rows[0];
  const line=row.lines[0]??null;
  const issues=finding&&line?[{ruleId:SB001.id,primaryLocation:{filePath:row.path,message:SB001_MESSAGE,
    textRange:{startLine:line}}}]:[];
  const same=(file,m)=>issues.some(i=>i.primaryLocation.filePath===file&&i.primaryLocation.textRange.startLine===m.line);
  const lint=eslint.filter(r=>!r.filePath.startsWith('node_modules/'))
    .map(r=>({filePath:r.filePath,messages:r.messages.filter(m=>!(dedupe&&same(r.filePath,m)))
      .map(({ruleId,severity,message,line,column,endLine,endColumn})=>({ruleId,severity,message,line,column,endLine,endColumn}))}))
    .filter(r=>r.messages.length);
  return {external:{rules:[SB001],issues},eslint:lint};
}
