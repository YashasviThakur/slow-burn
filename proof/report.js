import {samples} from './fix.js';
import {percentile} from './metrics.js';
import {readFileSync} from 'node:fs';
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
function panel(name,arm,rows,slots,ceiling){
  const width=252;
  const x=i=>30+width*i/(rows.length-1);
  const path=(key,scale)=>rows.map((r,i)=>x(i)+','+(130-108*r[key]/scale)).join(' ');
  const latency=rows.flatMap(r=>r.latency);
  const errors=rows.reduce((a,r)=>a+r.errors,0);
  const peak=key=>Math.max(...rows.map(r=>r[key]));
  const description=peak('busy')+' of '+slots+' slots busy at peak, '+peak('peak')+' queued';
  return '<article><h2>'+name+'</h2><b>'+description+'</b>'+
    '<svg role="img" aria-label="'+description+' by cycle" viewBox="0 0 312 170">'+
    '<g fill="#425970" font-size="11"><text x="2" y="24">'+slots+'</text><text x="286" y="24">'+ceiling+'</text>'+
    '<text x="12" y="134">0</text><text x="30" y="151">1</text><text x="120" y="151">Cycle</text><text x="258" y="151">'+rows.length+'</text></g>'+
    '<path d="M30 22H282V130H30Z M30 76H282" stroke="#c2cfdb" fill="none"/>'+
    '<polyline points="'+path('busy',slots)+'" stroke="#0069a2" stroke-width="4" fill="none"/>'+
    '<polyline points="'+path('peak',ceiling)+'" stroke="#af5000" stroke-width="2.5" stroke-dasharray="6 5" fill="none"/></svg>'+
    '<p>Normal failures <strong>'+errors+' / '+latency.length+'</strong><br>p50 / p95 / p99 (ms) <strong>'+
    [.5,.95,.99].map(p=>Math.round(percentile(latency,p))).join(' / ')+'</strong><br>Busy slots per trigger <strong>'+arm.decision.slope.toFixed(2)+'</strong> · R² '+arm.decision.r2.toFixed(2)+'</p></article>';
}
const optional=(db,name)=>db.has(name+'.json')?db.read(name+'.json'):null;
const plural=(n,word)=>n+' '+word+(n===1?'':'s');
const list=items=>'<ul>'+items.map(item=>'<li>'+item+'</li>').join('')+'</ul>';
function events(db){
  if(!db.has('trace.jsonl'))return [];
  return readFileSync(db.file('trace.jsonl'),'utf8').trim().split('\n').filter(Boolean).map(line=>JSON.parse(line));
}
const PHASES=['control','before','after'];

// One line per step, taken only from what each one saved. Scout is a
// deterministic ESLint step, not an Omega agent process like the others.
export function crewLines(db,{scout,fix,pull}){
  const detective=optional(db,'detective');
  const verifier=optional(db,'verifier.omega');
  const lines=['<strong>Scout</strong> (deterministic ESLint step): flagged '+plural(scout.flags,'line')+'; '+scout.hits+' matched the labels across four fixtures.'];
  if(detective)lines.push('<strong>Detective</strong>: blamed '+esc(detective.hypothesis)+' with '+esc(detective.confidence)+' confidence'+
    (detective.origin==='deterministic'?', worked out from the measurements alone':', with a Tirion turn')+'.'+
    (detective.contradicting?.length?' Ruled out: '+esc(detective.contradicting.join('; '))+'.':''));
  lines.push('<strong>Fixer</strong> ('+esc(fix.mode)+'): '+(fix.source?'proposed one line: <code>'+esc(fix.source)+'</code>':'found no guard it could stand behind.'));
  if(!verifier)lines.push('<strong>Verifier</strong>: no Omega receipt in this run, so only the Fixer\u2019s own regression result is shown: '+
    (fix.oldPass===false&&fix.newPass===true?'failed before, passed after.':'not a clean fail-then-pass.'));
  else lines.push('<strong>Verifier</strong>: re-ran the frozen test in a scratch copy and Omega '+
    (verifier.promotions?.includes('promote')?'promoted the guard.':'did not promote the guard.'));
  lines.push('<strong>SonarQube</strong>:'+(pull?.gate?gateLine(pull):' no draft opened yet, so it has not looked at this change.'));
  return lines;
}

// Everything that went wrong that the saved files can show. An empty night says so plainly.
export function wentWrong(db,{arms,data,cost,pull}){
  const trace=events(db);
  const problems=[];
  const resumes=trace.filter(e=>e.stage==='omega'&&e.detail==='resume').length;
  if(resumes)problems.push('The run stopped '+plural(resumes,'time')+' and picked up from its last Omega checkpoint without repeating finished stages.');
  for(const e of trace.filter(e=>/rejected|timeout|unavailable|stopped/.test(String(e.detail))))
    problems.push(esc(e.stage)+': '+esc(String(e.detail).slice(0,120))+'.');
  for(const phase of PHASES){
    const segments=trace.filter(e=>e.stage===phase&&String(e.detail).startsWith('new segment')).length;
    if(segments>1)problems.push('The '+phase+' arm started a fresh target '+segments+' times; only the last segment is charted.');
  }
  if(arms[0]?.decision.leak)problems.push('The control arm, which has no cancellations, still looked like a leak. Treat the result as suspect.');
  arms.forEach((arm,i)=>{
    const errors=data[i].reduce((sum,row)=>sum+row.errors,0);
    if(!errors)return;
    problems.push(PHASES[i]==='before'?'The original code failed '+plural(errors,'normal request')+' as the leak built up. That is the harm the night set out to show.':
      'The '+PHASES[i]+' arm had '+plural(errors,'failed normal request')+', which it should not have.');
  });
  if(cost==='unavailable')problems.push('The cost of at least one model turn was not recorded.');
  if(pull?.gate&&pull.gate.status!=='passed')problems.push('SonarQube did not pass on the draft.');
  return problems.length?problems:['Nothing that the saved trace and receipts can show. That is not proof that nothing happened between samples.'];
}

// What the person has to do or decide, most important first.
export function attention(db,{meta,good,pull}){
  const asks=[];
  if(!good)asks.push('Hold the change and read the trace before trying again.');
  else if(pull?.gate?.status==='passed'&&pull?.error)asks.push('SonarQube passed, but marking the draft ready failed. Open the draft and mark it ready yourself if the charts convince you.');
  else if(pull?.gate?.status==='passed')asks.push('The draft is ready for your review. Merge it only if the charts above convince you.');
  else if(pull?.url)asks.push('Review the draft, and wait for SonarQube to pass on it before merging.');
  else if(pull?.state==='already applied')asks.push('Nothing to merge: this guard is already on main.');
  else asks.push('If the guard looks right, open a draft with <code>npm run draft -- '+esc(meta.id)+'</code>. It waits for SonarQube before marking it ready.');
  if(meta.dirty)asks.push('The run used uncommitted changes, so it is not submission evidence.');
  if(meta.profile==='night'&&!meta.nodeMatchesPlan)asks.push('This night ran on Node '+esc(meta.node)+', not the planned version.');
  if(meta.profile==='night')asks.push('Commit <code>evidence/'+esc(meta.id)+'</code> so the night\u2019s log reaches the repository.');
  return asks;
}

export function lightLine(good,resumes){
  if(!good)return 'No victory lap this morning. The trace is there so we can see why.';
  return resumes?'The proxy slept through the night, even if the laptop didn\u2019t.':'The proxy had a quieter night than the people who built it.';
}

// What the SonarQube check on the draft said, in plain words. Only a finished, successful check reads as a pass.
export function gateLine(pull){
  const gate=pull?.gate;
  if(!gate)return '';
  const link=gate.url?' <a href="'+esc(gate.url)+'">See the check</a>.':'';
  const alreadyReady=pull.state==='ready for review';
  if(gate.status==='passed')return pull.error
    ? ' SonarQube passed on the draft, but marking it ready failed, so it is still a draft. Merging stays with you.'+link
    : ' SonarQube passed on the draft, so it is marked ready for your review. Merging stays with you.'+link;
  if(gate.status==='failed')return alreadyReady
    ? ' SonarQube did not pass on the pull request ('+esc(gate.conclusion)+'). It was already marked ready before this check, so it is not a draft; do not merge on this result.'+link
    : ' SonarQube did not pass on the draft ('+esc(gate.conclusion)+'), so it stays a draft.'+link;
  return alreadyReady
    ? ' SonarQube had not finished on the pull request when the crew stopped waiting. It was already marked ready before this check, so it is not a draft; wait for the check before merging.'
    : ' SonarQube had not finished on the draft when the crew stopped waiting, so it stays a draft.';
}
export function render(db){
  const get=name=>db.read(name+'.json');
  const meta=get('meta'),receipt=get('approval'),scout=get('scout'),fix=get('fixer');
  const arms=['control','before','after'].map(get).filter(a=>a.file);
  const data=arms.map(arm=>samples(db,arm).filter(row=>!row.warmup));
  const ceiling=Math.max(1,...data.flat().map(r=>r.peak));
  const costs=['detective','try1','try2','try3'].filter(x=>db.has(x+'.reserved.json'))
    .map(x=>db.has(x+'.usage.json')?get(x+'.usage').micros:null);
  const cost=costs.includes(null)?'unavailable':'$'+(costs.reduce((a,b)=>a+b,0)/1e6).toFixed(4);
  const labels=['01   No cancellation','02   Original','03   Candidate'];
  const night=meta.profile==='night';
  const good=receipt.status==='human review';
  const pull=db.has('pull.json')?get('pull'):null;
  const pr=pull?.url??null;
  const traced=data.flat();
  const actualMinutes=(Date.parse(traced.at(-1).at)-Date.parse(traced[0].at))/60000;
  const falseAlarms=arms[0].decision.leak?1:0;
  const html='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
  '<title>Slow Burn | '+esc(meta.id)+'</title><style>'+
  '*{box-sizing:border-box}body{margin:auto;max-width:1150px;padding:3%;font:16px/1.5 system-ui,sans-serif;color:#142c40}header{background:#10283b;color:#fff;padding:26px;border-top:6px solid #ffbc5a}small{font:13px monospace;letter-spacing:1px;color:#ffca75}h1{font:38px Georgia,serif;margin:13px 0}h2{font-size:18px}main{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}article{border:1px solid #c5d2de;padding:0 15px}svg{width:100%}b{font-size:13px}section{background:#eaf2f5;padding:12px 20px;margin-top:14px}section h2{margin:4px 0}ul{margin:6px 0;padding-left:20px}li{margin:3px 0}p{margin:10px 0}code,footer{overflow-wrap:anywhere}footer{font:12px/1.45 monospace;margin-top:12px}a{color:#005780}@media(max-width:760px){main{grid-template-columns:1fr}}@page{size:A4 landscape;margin:9mm}@media print{body{font-size:11px;padding:0}header{padding:12px}h1{font-size:24px}svg{height:120px}h2{font-size:14px}footer,small,b{font-size:10px}section{margin-top:6px;padding:6px}header,section{print-color-adjust:exact}}'+
  '</style><header><small>SLOW BURN / '+(night?'OVERNIGHT':'ACCELERATED MINI')+' / '+esc(meta.id)+'</small><h1>'+
  (good?'The proxy recovered. Review the guard.':esc(receipt.status))+'</h1>One local httpxy service · '+actualMinutes.toFixed(1)+' min between measured samples · '+esc(fix.mode)+' · '+cost+' estimated model usage</header>'+
  '<p><strong style="color:#0069a2">Solid · busy sockets, left axis</strong> &nbsp; <strong style="color:#af5000">Dashed · queue peak, right axis</strong> &nbsp; Direct upstream: '+(arms.every(a=>a.decision.upstream)?'healthy':'inconclusive')+'</p><main>'+
  arms.map((a,i)=>panel(labels[i],a,data[i],meta.policy.slots,ceiling)).join('')+'</main>'+
  '<section><strong>Human decision</strong> · '+(good?'Review this one-line proposal. No automatic merge.':'Hold the change and inspect the trace.')+
  (pr?' <a href="'+esc(pr)+'">Inspect the draft PR</a>':' No draft linked.')+gateLine(pull)+
  '<p><code>'+esc(fix.source??'No validated candidate')+'</code></p>'+
  (good?'Same lifecycle test failed before and passed after. ':'')+'Main gate covers the repository. Candidate approval is separate.</section>'+
  '<section><h2>The crew’s night</h2>'+list(crewLines(db,{scout,fix,pull}))+'</section>'+
  '<section><h2>What went wrong tonight</h2>'+list(wentWrong(db,{arms,data,cost,pull}))+'</section>'+
  '<section><h2>Needs your attention</h2>'+list(attention(db,{meta,good,pull}))+'</section>'+
  '<section><h2>What this run can’t tell you</h2>'+list(['One local httpxy service and one traffic seed. It shows the leak and the fix here, not how often it happens in production.',
    'Scout was checked on four labelled fixtures and its control raised '+falseAlarms+'/1 alarms. That sample is too small to measure its accuracy.',
    'The model cost is an estimate from recorded usage, not a bill.'])+'</section>'+
  '<p><em>'+lightLine(good,events(db).some(e=>e.detail==='resume'))+'</em></p>'+
  '<p><strong>Traffic</strong> · Seed '+meta.seed+', one trigger per five normal requests, '+meta.policy.interval+' ms nominal cycles. First '+meta.policy.warmup+' excluded. Local upstream idle timeout '+(night?'3 h':'60 s')+'. Three increasing batches follow the trigger phase. Client deadline 450 ms.</p>'+
  '<footer>Node '+meta.node+' · '+esc(meta.os)+' · httpxy '+meta.httpxy+'<br>Lock SHA-256 '+meta.lock+'<br>Run commit '+meta.revision+(meta.dirty?' (development changes present)':'')+' · '+costs.length+' model turns reserved · '+esc(get('detective').hypothesis)+'</footer></html>';
  db.save('morning.html',html);
}
