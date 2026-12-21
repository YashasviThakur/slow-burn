import {samples} from './fix.js';
import {percentile} from './metrics.js';
import {readFileSync} from 'node:fs';
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const optional=(db,name)=>db.has(name+'.json')?db.read(name+'.json'):null;
const plural=(n,word)=>n+' '+word+(n===1?'':'s');
const list=items=>'<ul>'+items.map(item=>'<li>'+item+'</li>').join('')+'</ul>';
function events(db){
  if(!db.has('trace.jsonl'))return [];
  return readFileSync(db.file('trace.jsonl'),'utf8').trim().split('\n').filter(Boolean).map(line=>JSON.parse(line));
}
const PHASES=['control','before','after'];

function verification(db,fix){
  const n=fix.attempts?.findLast(a=>typeof a.verified==='boolean')?.attempt??fix.attempt;
  if(!n)return optional(db,'verifier.omega');
  if(!Number.isInteger(n)||n<1||n>3)return null;
  const verdict=optional(db,'verify-'+n);
  if(verdict?.attempt===n)return verdict;
  return optional(db,n===1?'verifier.omega':'verifier-'+n+'.omega');
}

function verdictText(v){
  const promoted=v.passed??v.promotions?.includes('promote');
  const summary=v.attempt?'Attempt '+esc(v.attempt)+'. ':'';
  const results=v.lifecycle?.results;
  const counts=Array.isArray(results)&&results.length===v.lifecycle.total
    ?' Lifecycle checks passed '+results.filter(r=>r.passed===true).length+' of '+results.length+'.':'';
  return summary+(promoted?'Omega promoted the guard.':'Omega did not promote the guard.')+counts;
}

// One line per step, taken only from what each one saved. Scout is a
// deterministic ESLint step, not an Omega agent process like the others.
export function crewLines(db,{scout,fix,pull}){
  const detective=optional(db,'detective');
  const verifier=verification(db,fix);
  const lines=['<strong>Scout</strong> (deterministic ESLint step): flagged '+plural(scout.flags,'line')+'; '+scout.hits+' matched the labels across four fixtures.'];
  if(detective)lines.push('<strong>Detective</strong>: '+(detective.decision==='abstain'?'abstained, considered ':'ranked ')+esc(detective.hypothesis)+' with '+esc(detective.confidence)+' confidence'+
    (detective.origin==='deterministic'?', worked out from the measurements alone':detective.origin==='local fallback'?', using local fallback':', with a Tirion turn')+'.'+
    (detective.contradicting?.length?' Ruled out: '+esc(detective.contradicting.join('; '))+'.':''));
  lines.push('<strong>Fixer</strong> ('+esc(fix.mode)+'): '+(fix.source?'proposed one line: <code>'+esc(fix.source)+'</code>':'found no guard it could stand behind.'));
  if(!verifier)lines.push('<strong>Verifier</strong>: no Omega receipt in this run, so only the Fixer\u2019s own regression result is shown: '+
    (fix.oldPass===false&&fix.newPass===true?'failed before, passed after.':'not a clean fail-then-pass.'));
  else lines.push('<strong>Verifier</strong>: '+verdictText(verifier));
  lines.push('<strong>SonarQube</strong>:'+(pull?.gate?gateLine(pull):' no draft verdict recorded.'));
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
    problems.push(PHASES[i]==='before'?'In the original code, '+plural(errors,'normal request')+' timed out at the 450 ms deadline as the leak built up (queue peak is a separate count). That is the harm the night set out to show.':
      'The '+PHASES[i]+' arm had '+plural(errors,'normal request')+' timed out at the 450 ms deadline, which it should not have.');
  });
  if(cost==='unavailable')problems.push('The cost of at least one model turn was not recorded.');
  if(pull?.gate&&pull.gate.status!=='passed')problems.push('SonarQube did not pass on the draft.');
  return problems.length?problems:['Nothing that the saved trace and receipts can show. That is not proof that nothing happened between samples.'];
}

// What the person has to do or decide, most important first.
export function attention(db,{meta,good,pull}){
  const asks=[];
  if(meta.crewMode==='dry-run')return ['Dry-run only. Exclude this rehearsal from evidence and publication.'];
  if(!good)asks.push('Hold the change and read the trace before trying again.');
  else if(pull?.gate?.status==='passed'&&pull?.error)asks.push('SonarQube passed, but marking the draft ready failed. Open the draft and mark it ready yourself if the charts convince you.');
  else if(pull?.gate?.status==='passed')asks.push('The draft is ready for your review. Merge it only if the charts above convince you.');
  else if(pull?.url)asks.push('Review the draft, and wait for SonarQube to pass on it before merging.');
  else if(pull?.state==='already guarded')asks.push('The target already has a guard recognized by Scout. Compare it with the candidate before making any changes.');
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

const CSS=`
:root{--bg:#081120;--panel:#0e1c2e;--panel2:#122539;--line:#22394f;--ink:#e9eff5;--muted:#a9bccb;--faint:#7e97ab;
--amber:#ffb454;--ember:#ff8a4c;--teal:#5fd4c0;--green:#8be08b;--red:#ff8a75;
--sans:system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;
--serif:Georgia,"Iowan Old Style","Times New Roman",serif;
--mono:ui-monospace,"Cascadia Mono",Consolas,"SF Mono",Menlo,monospace}
*{box-sizing:border-box}
html{scroll-behavior:smooth}
body{margin:0;background:radial-gradient(1100px 480px at 85% -120px,#17334d 0,var(--bg) 58%) var(--bg);
color:var(--ink);font:16px/1.55 var(--sans);-webkit-font-smoothing:antialiased}
::selection{background:var(--amber);color:#201304}
a{color:var(--amber);text-underline-offset:3px}
a:focus-visible,input:focus-visible,summary:focus-visible{outline:2px solid var(--amber);outline-offset:3px;border-radius:4px}
.skip{position:absolute;left:-999px}.skip:focus{left:12px;top:12px;background:var(--amber);color:#201304;padding:8px 14px;z-index:9}
code{font-family:var(--mono);font-size:.92em;color:#ffd9a0;overflow-wrap:anywhere}
.mono{font-family:var(--mono)}
.topbar{position:sticky;top:0;z-index:5;display:flex;gap:18px;align-items:center;justify-content:space-between;flex-wrap:wrap;
padding:13px clamp(16px,4vw,44px);background:rgba(8,17,32,.92);backdrop-filter:blur(8px);border-bottom:1px solid var(--line)}
.brand{font:700 15px var(--mono);letter-spacing:.28em;display:flex;align-items:center;gap:11px}
.ember{width:11px;height:11px;border-radius:50%;background:radial-gradient(circle at 35% 35%,#ffe3b3,var(--ember) 65%,#b34a12);
box-shadow:0 0 14px 2px rgba(255,138,76,.55);animation:pulse 3.2s ease-in-out infinite}
@keyframes pulse{50%{box-shadow:0 0 4px 0 rgba(255,138,76,.3)}}
.top-meta{font:12px var(--mono);letter-spacing:.08em;color:var(--muted);text-transform:uppercase}
main{max-width:1180px;margin:auto;padding:clamp(20px,4vw,46px) clamp(16px,4vw,44px) 54px}
.kicker{font:700 12px var(--mono);letter-spacing:.22em;text-transform:uppercase;color:var(--amber);margin:0 0 12px}
.hero{display:grid;grid-template-columns:minmax(0,1.65fr) minmax(240px,1fr);gap:clamp(20px,4vw,52px);align-items:start}
h1{font:400 clamp(34px,5.2vw,58px)/1.08 var(--serif);letter-spacing:-.015em;margin:0 0 18px;max-width:15ch}
.summary p{color:var(--muted);font-size:17px;max-width:62ch;margin:0 0 10px}
.summary strong{color:var(--ink)}
.hero-side{display:grid;grid-template-columns:1fr 1fr;border:1px solid var(--line);border-radius:14px;overflow:hidden;background:var(--panel)}
.stat{padding:16px 18px;border-bottom:1px solid var(--line)}
.stat:nth-child(odd){border-right:1px solid var(--line)}
.stat b{display:block;font:400 34px/1.05 var(--serif);color:var(--ink)}
.stat b small{font-size:17px;color:var(--faint)}
.stat span{font:11px var(--mono);letter-spacing:.1em;text-transform:uppercase;color:var(--faint)}
.stat.bad b{color:var(--amber)}.stat.good b{color:var(--green)}
.decision{margin:30px 0 0;display:flex;justify-content:space-between;gap:24px;align-items:center;flex-wrap:wrap;
border:1px solid #6b4a1f;border-left:5px solid var(--amber);border-radius:14px;padding:22px 26px;
background:linear-gradient(100deg,rgba(255,180,84,.13),rgba(255,180,84,.03) 55%),var(--panel)}
.decision .kicker{margin-bottom:6px}
.decision-line{font:400 clamp(21px,2.6vw,27px)/1.25 var(--serif);margin:0 0 8px}
.decision p{margin:4px 0;color:var(--muted)}.decision strong{color:var(--ink)}
.guard code{background:#081120;border:1px solid var(--line);border-radius:8px;padding:7px 12px;display:inline-block;margin-top:6px}
.stamp{flex:none;transform:rotate(3deg);border:2px solid var(--amber);border-radius:8px;color:var(--amber);
font:700 17px var(--mono);letter-spacing:.14em;text-align:center;padding:12px 18px;text-transform:uppercase}
.stamp small{display:block;font-size:10px;letter-spacing:.3em;color:var(--muted);margin-top:3px}
.arms{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;margin:14px 0}
.arm{background:var(--panel);border:1px solid var(--line);border-top:4px solid var(--arm,var(--faint));border-radius:14px;padding:20px}
.arm-head{display:flex;gap:12px;align-items:flex-start}
.num{font:700 12px var(--mono);color:var(--faint);border:1px solid var(--line);border-radius:6px;padding:3px 7px;flex:none}
.arm h3{margin:0;font-size:18px}.arm-head p{margin:2px 0 0;color:var(--faint);font-size:13px}
.verdict{margin-left:auto;flex:none;font:700 11px var(--mono);letter-spacing:.08em;text-transform:uppercase;padding:5px 9px;border-radius:99px}
.verdict.bad{color:#201304;background:var(--amber)}.verdict.good{color:#0c2412;background:var(--green)}
.arm-nums{display:grid;grid-template-columns:1fr 1fr;gap:14px 10px;margin:20px 0 14px}
.arm-nums b{display:block;font:400 30px/1 var(--serif)}.arm-nums b small{font-size:15px;color:var(--faint)}
.arm-nums span{font:11px var(--mono);letter-spacing:.08em;text-transform:uppercase;color:var(--faint)}
.arm-foot{margin:0;padding-top:12px;border-top:1px dashed var(--line);color:var(--muted);font-size:13.5px}
.card{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:22px 26px;margin:14px 0}
.card-head{display:flex;align-items:baseline;gap:12px;border-bottom:1px solid var(--line);padding-bottom:12px;margin-bottom:16px}
.card-head h2{margin:0;font:400 24px/1.2 var(--serif)}
.card-head .note{margin-left:auto;font:11px var(--mono);letter-spacing:.1em;text-transform:uppercase;color:var(--faint);text-align:right}
.card p{color:var(--muted);max-width:78ch}.card p strong,.card li strong{color:var(--ink)}
.big-line{font:400 21px/1.35 var(--serif);color:var(--ink)!important}
.duo{display:grid;grid-template-columns:1fr 1fr;gap:14px}.duo .card{margin:0}
.duo{margin:14px 0}
ul{margin:6px 0;padding-left:20px;color:var(--muted)}li{margin:5px 0}
.missing{border:1px dashed #6b4a1f;border-radius:10px;padding:14px 16px;background:rgba(255,180,84,.05)}
.missing span{font:700 11px var(--mono);letter-spacing:.14em;text-transform:uppercase;color:var(--amber);display:block;margin-bottom:4px}
.fine{font-size:13.5px;color:var(--faint)!important}
.legend{display:flex;gap:22px;flex-wrap:wrap;list-style:none;padding:0;margin:0 0 6px;font:12px var(--mono);letter-spacing:.06em;text-transform:uppercase;color:var(--muted)}
.legend i{display:inline-block;width:22px;height:4px;border-radius:2px;margin-right:8px;vertical-align:middle}
.chart{margin:10px 0 4px}
.chart figcaption{display:flex;justify-content:space-between;gap:14px;flex-wrap:wrap;margin-bottom:4px}
.chart figcaption strong{font-size:16px}.chart figcaption span{color:var(--faint);font-size:13px}
.chart svg{width:100%;height:auto;display:block;background:var(--panel2);border:1px solid var(--line);border-radius:10px;touch-action:pan-y}
.grid{stroke:#1d3349;stroke-width:1}.axis{fill:var(--faint);font:11px var(--mono)}
.cross{stroke:var(--amber);stroke-width:1.4;stroke-dasharray:5 4;opacity:0}
.chart-summary{font-size:13.5px;color:var(--faint)!important;margin:7px 0 0}
.scrub{margin-top:18px;border-top:1px dashed var(--line);padding-top:16px}
.scrub label{font:700 12px var(--mono);letter-spacing:.12em;text-transform:uppercase;color:var(--muted)}
.scrub output{color:var(--amber)}
.scrub input{width:100%;accent-color:var(--amber);height:34px;cursor:pointer}
.readout{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:10px}
.readout div{border:1px solid var(--line);border-radius:10px;padding:11px 14px;background:var(--panel2);color:var(--muted);font-size:14px}
.readout b{color:var(--ink)}
.readout i{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:8px}
.scroll{overflow-x:auto}
table{width:100%;border-collapse:collapse;min-width:420px}
th{font:700 11px var(--mono);letter-spacing:.1em;text-transform:uppercase;color:var(--faint);text-align:left;padding:9px 10px;border-bottom:1px solid var(--line)}
td{padding:10px;border-bottom:1px solid #1a2e44;color:var(--muted);font-family:var(--mono);font-size:14px}
td:first-child{font-family:var(--sans);color:var(--ink)}
tr.total td{color:var(--ink);font-weight:700;border-top:2px solid var(--line)}
.good-t{color:var(--green)!important}.bad-t{color:var(--amber)!important}.muted{color:var(--faint)!important}
details.data-table{margin-top:16px}details summary{cursor:pointer;color:var(--amber);font:700 12px var(--mono);letter-spacing:.1em;text-transform:uppercase}
.code-grid{display:grid;grid-template-columns:1fr 1fr;gap:14px}
.code{background:#081120;border:1px solid var(--line);border-radius:12px;overflow:hidden}
.code-head{display:flex;justify-content:space-between;gap:12px;padding:11px 16px;border-bottom:1px solid var(--line);font-size:13px}
.code-head span{font-family:var(--mono);color:var(--faint);font-size:12px}
.code pre{margin:0;padding:14px 0;overflow-x:auto;font:13.5px/1.7 var(--mono);color:#cfe0ee}
.cl{display:block;padding:0 16px;white-space:pre}
.cl i{display:inline-block;width:26px;color:#4d6a82;font-style:normal;user-select:none}
.cl.mark{background:rgba(255,180,84,.14);box-shadow:inset 3px 0 var(--amber);color:#ffe3b3}
.timeline{list-style:none;margin:0;padding:0;max-height:430px;overflow:auto}
.timeline li{display:grid;grid-template-columns:118px 64px 110px 1fr;gap:12px;padding:8px 4px;border-bottom:1px solid #1a2e44;color:var(--muted);font-size:14px;align-items:baseline}
.timeline time{font-family:var(--mono);font-size:12.5px;color:var(--faint)}
.timeline .rel{font-family:var(--mono);font-size:12.5px;color:var(--amber)}
.timeline strong{font-family:var(--mono);font-size:12.5px;letter-spacing:.06em;text-transform:uppercase}
.evidence{list-style:none;padding:0;display:flex;flex-wrap:wrap;gap:9px}
.evidence a{font:13px var(--mono);border:1px solid var(--line);border-radius:99px;padding:7px 14px;text-decoration:none;background:var(--panel2)}
.evidence a:hover{border-color:var(--amber)}
.light{font:italic 19px var(--serif);color:var(--muted);margin:26px 0 8px}
footer{margin-top:22px;padding-top:16px;border-top:1px solid var(--line);font:12px/1.7 var(--mono);color:var(--faint);overflow-wrap:anywhere}
@media(max-width:900px){.hero{grid-template-columns:1fr}.arms{grid-template-columns:1fr}.duo{grid-template-columns:1fr}.code-grid{grid-template-columns:1fr}}
@media(max-width:560px){body{font-size:15px}.card{padding:18px}.decision{padding:18px}.stamp{transform:none}
.timeline li{grid-template-columns:104px 1fr;grid-template-rows:auto auto}.timeline .rel{display:none}
.hero-side{grid-template-columns:1fr 1fr}.stat b{font-size:27px}h1{max-width:none}.top-meta{display:none}.top-meta.mono{display:block}}
@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}.ember{animation:none}*{transition:none!important}}
@page{size:A4 landscape;margin:8mm}
@media print{
body{background:#fff;color:#14202e;font-size:10.5px}
.topbar{position:static;background:#fff;border-bottom:2px solid #14202e;padding:0 0 6px}
.top-meta,.summary p,.card p,ul,.arm-foot,.decision p{color:#33475c}
main{max-width:none;padding:10px 0 0}
.hero{gap:18px}h1{font-size:30px;margin-bottom:8px}.summary p{font-size:12px}
.hero-side,.arm,.card,.decision,.chart svg,.code{background:#fff;border-color:#b9c6d2}
.stat b,.card p strong,.decision-line,.big-line,.arm h3,.chart figcaption strong{color:#14202e}
.stat{padding:8px 12px}.stat b{font-size:22px}
.decision{margin-top:12px;padding:12px 16px}.stamp{transform:none;padding:7px 12px;font-size:13px}
.arms{gap:8px;margin:8px 0}.arm{padding:12px}.arm-nums{margin:10px 0 8px}.arm-nums b{font-size:20px}
.card{padding:12px 16px;margin:8px 0;break-inside:avoid}.card-head{margin-bottom:8px;padding-bottom:7px}.card-head h2{font-size:17px}
.duo{gap:8px;margin:8px 0}
.chart svg{max-height:150px}.scrub,.skip,details.data-table{display:none}
.timeline{max-height:none}.timeline li{padding:3px 2px;font-size:11px}
.code pre{color:#14202e;font-size:11px}.cl.mark{background:#fdeeda;color:#14202e}
td,th{padding:5px 8px;font-size:11.5px}
.evidence a{background:#fff}
footer{color:#5a6d7f}
*{print-color-adjust:exact;-webkit-print-color-adjust:exact}
}
`;

const SCRUB_JS=`
(function(){
  var data=/*DATA*/;
  var input=document.getElementById('scrub');
  if(!input||!data.length)return;
  var out=document.getElementById('scrub-out'),readout=document.getElementById('readout');
  var cycles=Math.max.apply(null,data.map(function(a){return a.busy.length;}));
  var L=46,pw=660-46-14;
  function x(i){return cycles<=1?L+pw/2:L+pw*i/(cycles-1);}
  function show(i){
    input.value=i+1;
    if(out)out.textContent=(i+1)+' of '+cycles;
    ['chart-busy','chart-queue'].forEach(function(id){
      var svg=document.getElementById(id);if(!svg)return;
      var line=svg.querySelector('.cross');
      if(line){line.setAttribute('x1',x(i));line.setAttribute('x2',x(i));line.style.opacity=1;}
    });
    if(readout)readout.innerHTML=data.filter(function(a){return a.busy.length>i;}).map(function(a){
      var when=a.at[i]?(' · '+a.at[i].slice(11,19)+' UTC'):'';
      return '<div><i style="background:'+a.color+'"></i><b>'+a.name+'</b><br>'+a.busy[i]+' busy · queue '+a.queue[i]+' · '+a.errors[i]+' timed out this cycle'+when+'</div>';
    }).join('');
  }
  input.addEventListener('input',function(){show(Number(input.value)-1);});
  ['chart-busy','chart-queue'].forEach(function(id){
    var svg=document.getElementById(id);if(!svg)return;
    svg.addEventListener('pointermove',function(ev){
      var r=svg.getBoundingClientRect();
      var px=(ev.clientX-r.left)/r.width*660;
      var i=Math.round((px-L)/pw*(cycles-1));
      show(Math.max(0,Math.min(cycles-1,i)));
    });
  });
  show(cycles-1);
})();
`;

// ---------------------------------------------------------------------------
// Morning Report renderer (redesigned).
//
// One self-contained, offline HTML file: no CDN, no fonts, no external
// requests of any kind. Every number below is computed from the run's own
// saved evidence; anything the evidence does not contain renders as an
// explicit missing-data state instead of being estimated or invented.
// ---------------------------------------------------------------------------

const ARM_META={
  control:{n:'01',name:'Healthy control',sub:'Same schedule, no cancellations',color:'#5fd4c0'},
  before:{n:'02',name:'Original code',sub:'Cancellations replayed, no guard',color:'#ffb454'},
  after:{n:'03',name:'Repaired candidate',sub:'Same cancellations, guard applied',color:'#8be08b'},
};
const fmt=(v,d=0)=>v==null||Number.isNaN(v)?'—':Number(v).toFixed(d);
const clock=at=>{const t=Date.parse(at);return Number.isNaN(t)?'—':new Date(t).toISOString().slice(11,19)+' UTC';};
const day=at=>{const t=Date.parse(at);return Number.isNaN(t)?'':new Date(t).toISOString().slice(0,10);};
function jsonl(db,name){
  if(!db.has(name))return null;
  try{return readFileSync(db.file(name),'utf8').trim().split('\n').filter(Boolean).map(l=>JSON.parse(l));}
  catch{return null;}
}
const missing=what=>'<p class="missing"><span>Not recorded</span> '+what+'</p>';
const section=(n,title,body,note='')=>'<section class="card"><div class="card-head"><span class="num">'+n+'</span><h2>'+title+'</h2>'+(note?'<span class="note">'+note+'</span>':'')+'</div>'+body+'</section>';

// Server-rendered SVG line chart. The scrubber only moves a crosshair over
// it, so the chart is complete with JavaScript off and in print.
function chart(id,title,unit,series,maxY,cycles,summary){
  const W=660,H=238,L=46,R=14,T=14,B=30,pw=W-L-R,ph=H-T-B;
  const x=i=>cycles<=1?L+pw/2:L+pw*i/(cycles-1);
  const y=v=>T+ph-(maxY?ph*Math.min(v,maxY)/maxY:0);
  const ticks=[0,.25,.5,.75,1].map(f=>Math.round(maxY*f));
  let g='';
  for(const t of [...new Set(ticks)])
    g+='<line x1="'+L+'" x2="'+(W-R)+'" y1="'+y(t)+'" y2="'+y(t)+'" class="grid"/><text x="'+(L-7)+'" y="'+(y(t)+4)+'" class="axis" text-anchor="end">'+t+'</text>';
  for(let i=0;i<cycles;i+=Math.max(1,Math.floor(cycles/8)))
    g+='<text x="'+x(i)+'" y="'+(H-8)+'" class="axis" text-anchor="middle">'+(i+1)+'</text>';
  let lines='';
  for(const s of series){
    if(!s.values.length)continue;
    lines+='<polyline points="'+s.values.map((v,i)=>x(i).toFixed(1)+','+y(v).toFixed(1)).join(' ')+
      '" fill="none" stroke="'+s.color+'" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>';
    s.values.forEach((v,i)=>{lines+='<circle cx="'+x(i).toFixed(1)+'" cy="'+y(v).toFixed(1)+'" r="3" fill="'+s.color+'"/>';});
  }
  return '<figure class="chart"><figcaption><strong>'+title+'</strong><span>'+unit+'</span></figcaption>'+
    '<svg id="'+id+'" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(summary)+'">'+g+lines+
    '<line class="cross" x1="-10" x2="-10" y1="'+T+'" y2="'+(T+ph)+'"/></svg>'+
    '<p class="chart-summary">'+esc(summary)+'</p></figure>';
}

export function render(db,{note}={}){
  const meta=optional(db,'meta')??{};
  const receipt=optional(db,'approval')??{};
  const scout=optional(db,'scout');
  const fix=optional(db,'fixer')??{};
  const detective=optional(db,'detective');
  const packet=optional(db,'packet');
  const pull=optional(db,'pull');
  const heartbeat=optional(db,'heartbeat');
  const sonarExternal=optional(db,'sonar-external');
  const slots=meta.policy?.slots??null;
  const night=meta.profile==='night';
  const good=receipt.status==='human review';
  const trace=events(db);
  const omega=jsonl(db,'omega-trace.jsonl');
  const drill=jsonl(db,'crash-drill.jsonl');

  // Arms, in story order, keeping whichever the evidence actually has.
  const arms=PHASES.map(phase=>{
    const arm=optional(db,phase);
    if(!arm?.file||!db.has(arm.file))return{phase,arm:null,rows:[],latency:[],errors:0,peakBusy:null,peakQueue:null,late:null};
    let rows=[];try{rows=samples(db,arm).filter(r=>!r.warmup);}catch{rows=[];}
    const latency=rows.flatMap(r=>Array.isArray(r.latency)?r.latency:[]);
    return{phase,arm,rows,latency,
      peakBusy:rows.length?Math.max(...rows.map(r=>r.busy??0)):null,
      peakQueue:rows.length?Math.max(...rows.map(r=>r.peak??0)):null,
      errors:rows.reduce((a,r)=>a+(r.errors??0),0),
      late:rows.at(-1)?.late??null};
  });
  const byPhase=Object.fromEntries(arms.map(a=>[a.phase,a]));
  const cycles=Math.max(0,...arms.map(a=>a.rows.length));
  const ceiling=Math.max(1,...arms.flatMap(a=>a.rows.map(r=>r.peak??0)));
  const traced=arms.flatMap(a=>a.rows).filter(r=>r.at);
  const spanMin=traced.length>1?(Math.max(...traced.map(r=>Date.parse(r.at)))-Math.min(...traced.map(r=>Date.parse(r.at))))/60000:null;
  const before=byPhase.before,after=byPhase.after,control=byPhase.control;
  const slope=before.arm?.decision?.slope,r2=before.arm?.decision?.r2;

  // Model usage: recorded micros are the provider's estimated USD. A
  // reservation with no usage file means the cost is genuinely unknown.
  const labels=['detective','try1','try2','try3'];
  const usageRows=labels.filter(l=>db.has(l+'.usage.json')||db.has(l+'.reserved.json')).map(l=>({
    label:l,micros:db.has(l+'.usage.json')?(optional(db,l+'.usage')?.micros??null):null}));
  const costUnknown=usageRows.some(u=>u.micros==null);
  const cost=usageRows.length&&!costUnknown?'$'+(usageRows.reduce((a,u)=>a+u.micros,0)/1e6).toFixed(4)
    :usageRows.length?'unavailable':'not recorded';
  const costForProblems=costUnknown?'unavailable':cost;

  const headline=good?'The pool stopped leaking. The guard is yours to judge.'
    :esc(receipt.status??'The evidence is incomplete.');
  const summaryBits=[];
  if(before.rows.length)summaryBits.push('Replaying client cancellations against the original code retained <strong>'+fmt(slope,2)+
    ' busy slot'+(slope===1?'':'s')+' per trigger</strong> (R² '+fmt(r2,2)+') until all <strong>'+before.peakBusy+' of '+(slots??'?')+
    ' slots</strong> were busy, the queue peaked at <strong>'+before.peakQueue+'</strong>, and <strong>'+before.errors+
    ' normal requests timed out at the 450 ms deadline</strong> (queue peak is a separate count, never added) — while direct upstream probes stayed '+(before.arm.decision.upstream?'healthy':'inconclusive')+'.');
  if(control.rows.length)summaryBits.push('The no-cancellation control stayed flat ('+control.peakBusy+' busy, '+control.errors+' timed out), so the schedule alone does not explain it.');
  if(after.rows.length)summaryBits.push('With the one-line guard, the same cancellations left <strong>'+after.peakBusy+' slots busy, queue '+after.peakQueue+', '+after.errors+' timed out</strong>.');
  if(!summaryBits.length)summaryBits.push('No measured arm data was saved for this run, so there is no result to summarise. The sections below show exactly what is missing.');

  const stat=(v,l,cls='')=>'<div class="stat '+cls+'"><b>'+v+'</b><span>'+l+'</span></div>';
  const stats=[
    before.rows.length?stat(before.peakBusy+'<small> / '+(slots??'?')+'</small>','busy slots at peak, original','bad'):'',
    before.rows.length?stat(before.peakQueue,'queue peak, original','bad'):'',
    before.rows.length?stat(before.errors,'timed out at 450 ms, original','bad'):'',
    after.rows.length?stat(after.errors,'timed out at 450 ms, repaired','good'):'',
    slope!=null?stat(fmt(slope,2),'slots retained per trigger'):'',
    stat(esc(cost),'estimated model usage'),
  ].join('');

  const armCard=a=>{
    const m=ARM_META[a.phase];
    if(!a.rows.length)return '<article class="arm missing-arm"><div class="arm-head"><span class="num">'+m.n+'</span><div><h3>'+m.name+'</h3><p>'+m.sub+'</p></div></div>'+
      missing('No samples for the '+a.phase+' arm were saved in this run.')+'</article>';
    const d=a.arm.decision??{};
    const verdict=a.phase==='before'?(d.leak?'Leak confirmed':'No leak detected'):d.flat?'Flat — no retention':'Not flat';
    return '<article class="arm" style="--arm:'+m.color+'"><div class="arm-head"><span class="num">'+m.n+'</span><div><h3>'+m.name+'</h3><p>'+m.sub+'</p></div>'+
      '<span class="verdict '+(a.phase==='before'&&d.leak?'bad':'good')+'">'+verdict+'</span></div>'+
      '<div class="arm-nums"><div><b>'+a.peakBusy+'<small>/'+(slots??'?')+'</small></b><span>busy at peak</span></div>'+
      '<div><b>'+a.peakQueue+'</b><span>queue peak</span></div><div><b>'+a.errors+'</b><span>timed out at 450 ms</span></div>'+
      '<div><b>'+fmt(d.slope,2)+'</b><span>slots / trigger · R² '+fmt(d.r2,2)+'</span></div></div>'+
      '<p class="arm-foot">Direct upstream '+(d.upstream?'healthy throughout':'inconclusive')+' · late dispatch attempts '+(a.late??'—')+' · '+a.rows.length+' measured cycles</p></article>';
  };

  // --- Synchronised charts -------------------------------------------------
  const seriesFor=key=>arms.filter(a=>a.rows.length).map(a=>({name:ARM_META[a.phase].name,color:ARM_META[a.phase].color,values:a.rows.map(r=>r[key]??0)}));
  const busySummary=arms.filter(a=>a.rows.length).map(a=>ARM_META[a.phase].name+' peaked at '+a.peakBusy+' of '+(slots??'?')+' busy slots').join('; ')+'.';
  const queueSummary=arms.filter(a=>a.rows.length).map(a=>ARM_META[a.phase].name+' queue peaked at '+a.peakQueue).join('; ')+'.';
  const legend='<ul class="legend">'+arms.filter(a=>a.rows.length).map(a=>'<li><i style="background:'+ARM_META[a.phase].color+'"></i>'+ARM_META[a.phase].name+'</li>').join('')+'</ul>';
  const scrubData=arms.map(a=>({phase:a.phase,name:ARM_META[a.phase].name,color:ARM_META[a.phase].color,
    busy:a.rows.map(r=>r.busy??0),queue:a.rows.map(r=>r.peak??0),errors:a.rows.map(r=>r.errors??0),at:a.rows.map(r=>r.at??null)}));
  const dataTable='<details class="data-table"><summary>Chart data as a table</summary><div class="scroll"><table><thead><tr><th>Cycle</th>'+
    arms.filter(a=>a.rows.length).map(a=>'<th>'+ARM_META[a.phase].name+' busy</th><th>queue</th><th>timed out</th>').join('')+'</tr></thead><tbody>'+
    Array.from({length:cycles},(_,i)=>'<tr><td>'+(i+1)+'</td>'+arms.filter(a=>a.rows.length).map(a=>'<td>'+(a.rows[i]?.busy??'—')+'</td><td>'+(a.rows[i]?.peak??'—')+'</td><td>'+(a.rows[i]?.errors??'—')+'</td>').join('')+'</tr>').join('')+
    '</tbody></table></div></details>';
  const chartsBody=cycles?legend+
    chart('chart-busy','Busy sockets','slots held, by measured cycle',seriesFor('busy'),slots??Math.max(1,...arms.map(a=>a.peakBusy??0)),cycles,'Busy sockets by cycle. '+busySummary)+
    chart('chart-queue','Queue growth','peak queued requests, by measured cycle',seriesFor('peak'),ceiling,cycles,'Queue peak by cycle. '+queueSummary)+
    '<div class="scrub"><label for="scrub">Scrub both charts together — measured cycle <output id="scrub-out" for="scrub">'+cycles+' of '+cycles+'</output></label>'+
    '<input type="range" id="scrub" min="1" max="'+cycles+'" step="1" value="'+cycles+'" aria-describedby="readout">'+
    '<div id="readout" class="readout" aria-live="polite"></div></div>'+dataTable
    :missing('No arm samples were saved, so there is nothing to chart.');

  // --- Latency -------------------------------------------------------------
  const latRows=arms.filter(a=>a.rows.length).map(a=>{
    if(!a.latency.length)return '<tr><td>'+ARM_META[a.phase].name+'</td><td colspan="5" class="muted">No latency samples recorded for this arm.</td></tr>';
    const p=q=>fmt(Math.round(percentile(a.latency,q)));
    return '<tr><td>'+ARM_META[a.phase].name+'</td><td>'+a.latency.length+'</td><td>'+p(.5)+'</td><td>'+p(.95)+'</td><td>'+p(.99)+'</td><td>'+a.errors+'</td></tr>';
  }).join('');
  const latencyBody=arms.some(a=>a.latency.length)
    ?'<div class="scroll"><table><thead><tr><th>Arm</th><th>Samples</th><th>p50</th><th>p95</th><th>p99</th><th>Timed out</th></tr></thead><tbody>'+latRows+'</tbody></table></div>'+
     '<p class="fine">Milliseconds, over every recorded normal-request latency in the arm — including requests that hit the 450&nbsp;ms client deadline, which is why the original arm sits at the deadline rather than merely running slowly. Percentiles use the nearest-rank method over the pooled samples; per-cycle latency distributions are not summarised in the evidence.</p>'
    :missing('No latency arrays were saved for any arm, so no percentiles can be shown.');

  // --- Forecast + rejected workaround --------------------------------------
  const canForecast=slope>0&&r2>=0.8&&slots;
  const exhaust=canForecast?Math.ceil(slots/slope):null;
  const forecastBody=canForecast
    ?'<p class="big-line">≈ <strong>'+exhaust+' trigger cycles</strong> to exhaust a '+slots+'-slot pool at the measured rate.</p>'+
     '<p>Method: linear projection from the fitted retention slope ('+fmt(slope,2)+' slots per trigger, R² '+fmt(r2,2)+
     ' over '+before.rows.length+' measured cycles). At the nominal '+(meta.policy?.interval??'—')+'&nbsp;ms cycle that is about '+
     fmt(exhaust*(meta.policy?.interval??0)/1000,1)+'&nbsp;s of <em>accelerated replay schedule</em> — the trigger rate is artificial, so this is a statement about triggers, not a production time-to-failure. A production forecast would need a real cancellation rate, which this run does not measure.</p>'
    :missing('The measured slope and fit quality do not justify a time-to-exhaustion projection for this run.');
  const workaroundBody='<p class="big-line">Doubling the pool buys triggers, not safety.</p>'+
    '<p>No doubled-pool arm was measured in this run, so there is no chart for it — that absence is deliberate, not an oversight to paper over. '+
    (canForecast?'The arithmetic from the measured slope is unforgiving anyway: a '+(slots*2)+'-slot pool exhausts after ≈'+Math.ceil(slots*2/slope)+
      ' trigger cycles instead of ≈'+exhaust+', with the same '+fmt(slope,2)+' slots retained per trigger and the same queue behind it. Capacity delays the incident; only refusing to dispatch into a closed response ends it.':'')+'</p>';

  // --- Root cause ----------------------------------------------------------
  const dispatch=packet?.code??'return proxy.web(req, res, options);';
  const rootBody=(detective
    ?'<p class="big-line">'+(detective.decision==='abstain'?'Abstained':esc(detective.hypothesis==='dispatch'?'Dispatch after close':detective.hypothesis))+' with '+esc(detective.confidence??'unstated')+' confidence'+
      (detective.origin==='deterministic'?', worked out from the measurements alone':detective.origin?', via a '+esc(detective.origin)+' turn':'')+'.</p>'
    :missing('No detective verdict was saved for this run.'))+
    (packet?.difference?'<p>'+esc(packet.difference)+' The flagged line is <code>'+esc(dispatch)+'</code>'+(packet.flaggedLine?' (fixtures/forward.js, line '+packet.flaggedLine+')':'')+'.</p>':'')+
    (detective?.supporting?.length?'<p><strong>Supporting:</strong> '+esc(detective.supporting.join(' · '))+'</p>':'')+
    (detective?.contradicting?.length?'<p><strong>Ruled out:</strong> '+esc(detective.contradicting.join('; '))+'</p>':'')+
    (scout?'<p>Scout (deterministic ESLint step) flagged '+plural(scout.flags??0,'line')+'; '+(scout.hits??0)+' matched the labels across four fixtures. That is a small labelled sample, not a measured accuracy.</p>':'');

  // --- Code comparison + regression ----------------------------------------
  const codePanel=(title,path,lines,mark)=>'<div class="code"><div class="code-head"><strong>'+title+'</strong><span>'+path+'</span></div><pre>'+
    lines.map((l,i)=>'<span class="cl'+(i===mark?' mark':'')+'"><i>'+(i+1)+'</i>'+esc(l)+'</span>').join('')+'</pre></div>';
  const beforeLines=['export function forward(proxy, req, res, options) {','  '+dispatch,'}'];
  const afterLines=fix.source?['export function forward(proxy, req, res, options) {','  '+fix.source,'  '+dispatch,'}']:null;
  const codeBody='<div class="code-grid">'+codePanel('Before','fixtures/forward.js (frozen)',beforeLines,1)+
    (afterLines?codePanel('After','example/forward.js (candidate)',afterLines,1)
      :'<div class="code">'+missing('No validated guard was saved, so there is no “after” to show.')+'</div>')+'</div>'+
    '<p class="fine">One added line, reconstructed from the saved guard predicate and the flagged dispatch line. Raw model output never runs: only a grammar-checked predicate from a fixed template is executed.</p>';
  const verifier=verification(db,fix);
  const regressionBody=(fix.oldPass!==undefined||fix.newPass!==undefined
    ?'<div class="scroll"><table><thead><tr><th>Same lifecycle test</th><th>Result</th></tr></thead><tbody>'+
     '<tr><td>Original code (fixtures/forward.js)</td><td class="'+(fix.oldPass?'bad-t':'good-t')+'">'+(fix.oldPass?'Passed — test does not discriminate':'Failed, as it must')+'</td></tr>'+
     '<tr><td>Candidate guard</td><td class="'+(fix.newPass?'good-t':'bad-t')+'">'+(fix.newPass?'Passed':'Failed')+'</td></tr></tbody></table></div>'
    :missing('No regression result was saved with the fixer receipt.'))+
    (fix.case?'<p>Fixer-supplied regression case: <code>'+esc(JSON.stringify(fix.case))+'</code></p>'
      :'<p class="fine">No fixer-supplied regression case is recorded in this run’s fixer receipt; only the built-in lifecycle test above is evidenced.</p>')+
    '<p>'+(verifier?verdictText(verifier)
      :'No independent Verifier Omega receipt exists in this run, so the regression result above is the Fixer’s own — treat it as one witness, not two.')+'</p>';

  // --- Timelines ------------------------------------------------------------
  const t0=trace.length?Date.parse(trace[0].at):null;
  const rel=at=>t0==null||Number.isNaN(Date.parse(at))?'':'+'+fmt((Date.parse(at)-t0)/1000,1)+'s';
  const describe=e=>{
    const d=String(e.detail??'');
    if(d.startsWith('{')){try{const j=JSON.parse(d);return 'decision: slope '+j.slope+', R² '+j.r2+', leak '+j.leak+', upstream '+(j.upstream?'healthy':'inconclusive');}catch{return d;}}
    if(d.startsWith('new segment'))return 'new measurement segment';
    return d;
  };
  const timelineBody=trace.length
    ?'<ol class="timeline">'+trace.map(e=>'<li><time>'+clock(e.at)+'</time><span class="rel">'+rel(e.at)+'</span><strong>'+esc(e.stage)+'</strong><span>'+esc(describe(e))+'</span></li>').join('')+'</ol>'
    :missing('No trace.jsonl was saved for this run.');
  const checkpoints=omega?omega.filter(e=>e.kind==='workflow.checkpointed').length:null;
  const steps=omega?[...new Set(omega.filter(e=>e.kind==='workflow.step.finished').map(e=>e.node))]:[];
  const drillResumes=drill?drill.filter(e=>e.stage==='omega'&&e.detail==='resume').length:null;
  const recoveryBody=
    (omega?'<p>Omega checkpointed <strong>'+checkpoints+' times</strong> across steps: '+esc(steps.join(' → '))+'.</p>'
      :missing('No omega-trace.jsonl was saved, so checkpointing cannot be evidenced here.'))+
    (trace.some(e=>e.detail==='resume')?'<p>This run resumed from an Omega checkpoint mid-flight.</p>':'<p>This run completed in a single pass; no resume appears in its trace.</p>')+
    (drill?'<p><strong>Separate crash drill</strong> (crash-drill.jsonl, not this run): the coordinator was killed after the candidate was staged; it resumed '+plural(drillResumes,'time')+
      ', the Fixer was entered '+drill.filter(e=>e.stage==='fixer'&&e.detail==='start').length+' times with '+
      drill.filter(e=>e.detail==='Tirion launch reserved').length+' model reservations, and the handoff completed '+
      drill.filter(e=>e.stage==='handoff'&&e.detail==='complete').length+' time.</p>':'')+
    (heartbeat?'<p class="fine">Last heartbeat: '+esc(heartbeat.phase??'')+' phase, '+heartbeat.completed+'/'+heartbeat.count+' cycles at '+clock(heartbeat.at)+'.</p>':'');

  // --- SonarQube + usage ----------------------------------------------------
  const sonarBody=(pull
    ?'<p>Draft pull request: '+(pull.url?'<a href="'+esc(pull.url)+'">'+esc(pull.url)+'</a>':'not linked')+
      ' · state '+esc(pull.state??'unknown')+(pull.head?' · head <code>'+esc(pull.head)+'</code>':'')+'.</p>'
    :missing('No pull.json was saved; no draft is evidenced for this run.'))+
    (pull?.gate?'<p>'+gateLine(pull).trim()+'</p>'
      :'<p class="big-line">No SonarQube verdict is recorded for this draft.</p><p>pull.json carries no gate result, so this report cannot claim the check passed, failed, or even ran. The main repository gate covers the repository; candidate approval is separate, and an analysis on a different revision does not approve this change.</p>')+
    (sonarExternal?.issues?.length?'<p>A prepared external finding exists locally: <strong>'+esc(sonarExternal.issues[0].ruleId)+'</strong> “'+
      esc(sonarExternal.rules?.[0]?.name??'')+'” at '+esc(sonarExternal.issues[0].primaryLocation?.filePath??'')+':'+
      (sonarExternal.issues[0].primaryLocation?.textRange?.startLine??'')+' — “'+esc(sonarExternal.issues[0].primaryLocation?.message??'')+'”.</p>':'')+
    '<p class="fine">Honest status of the CI import for this run bundle only (docs/sonar-import.md): this bundle contains no import receipt, so this run by itself does not show an import. The workflow requires credentials, targets a separate SonarQube Cloud project, and does not feed the main project’s quality gate. Any import evidence outside this bundle is recorded separately and is not claimed here.</p>';
  const usageBody=usageRows.length
    ?'<div class="scroll"><table><thead><tr><th>Model turn</th><th>Recorded usage</th></tr></thead><tbody>'+
     usageRows.map(u=>'<tr><td>'+esc(u.label)+'</td><td>'+(u.micros==null?'reserved, usage not recorded':'$'+(u.micros/1e6).toFixed(4)+' estimated')+'</td></tr>').join('')+
     '<tr class="total"><td>Total ('+usageRows.length+' turn'+(usageRows.length===1?'':'s')+')</td><td>'+esc(cost)+'</td></tr></tbody></table></div>'+
     '<p class="fine">Figures are the provider-returned cost estimates saved per turn (micros of USD), not a bill. Token counts and model names were not saved in this run’s usage files, so they are not shown.</p>'
    :missing('No usage files were saved, so model cost cannot be shown — and will not be guessed.');

  // --- Evidence links --------------------------------------------------------
  const known=['meta.json','approval.json','scout.json','packet.json','detective.json','fixer.json','pull.json',
    'heartbeat.json','sonar-external.json','trace.jsonl','omega-trace.jsonl','crash-drill.jsonl',
    'control.json','before.json','after.json','detective.usage.json','try1.usage.json','try2.usage.json','try3.usage.json',
    'segments.json','crew.json','sonar-eslint.json','candidate.js','verifier.omega.json',
    ...[1,2,3].flatMap(n=>['verify-'+n+'.json','proposal-'+n+'.json','verifier-'+n+'.omega.json']),
    ...arms.map(a=>a.arm?.file).filter(Boolean)];
  const evidenceFiles=[...new Set(known)].filter(f=>db.has(f));
  const evidenceBody=evidenceFiles.length
    ?'<ul class="evidence">'+evidenceFiles.map(f=>'<li><a href="'+esc(f)+'">'+esc(f)+'</a></li>').join('')+'</ul>'+
     '<p class="fine">Relative links into the same folder as this report, so the whole evidence bundle stays inspectable offline.</p>'
    :missing('No evidence files were found beside this report.');

  const uncertainties=[
    'One local httpxy service and one traffic seed'+(meta.seed!=null?' (seed '+meta.seed+')':'')+'. It shows the leak and the fix here, not how often either happens in production.',
    scout?'Scout was checked on four labelled fixtures and its control raised '+(control.arm?.decision?.leak?1:0)+'/1 alarms. That sample is too small to measure its accuracy.':null,
    'The model cost is an estimate from recorded usage, not a bill.',
    !verifier?'No independent Verifier receipt: the regression pass is the Fixer’s own result.':null,
    !pull?.gate?'No SonarQube verdict is recorded for the draft, and the separate CI import is unverified.':null,
    !fix.case?'No fixer-supplied regression case is recorded in this run.':null,
    night?null:'This is an accelerated mini replay, not an overnight run. Nothing here evidences endurance, sleep/resume of the host, or a six-hour shift.',
  ].filter(Boolean);

  const crewBody=scout?list(crewLines(db,{scout,fix,pull})):missing('No scout receipt was saved, so the crew summary cannot be assembled.');
  const runDate=traced.length?day(traced[0].at):'';
  const decisionBody='<div class="decision"><div><span class="kicker">Human decision</span><p class="decision-line">'+
    (good?'Review this one-line proposal. No automatic merge.':'Hold the change and inspect the trace.')+'</p>'+
    '<p>Status <strong>'+esc(receipt.status??'not recorded')+'</strong> · merge '+(receipt.merge===false?'explicitly <strong>not</strong> authorised':esc(String(receipt.merge??'not recorded')))+
    (pull?.url?' · <a href="'+esc(pull.url)+'">Inspect the draft PR</a>':' · No draft linked.')+'</p>'+
    (fix.source?'<p class="guard"><code>'+esc(fix.source)+'</code></p>':'')+
    (good?'<p class="fine">Same lifecycle test failed before and passed after. Main gate covers the repository; candidate approval is separate.</p>':'')+
    '</div><div class="stamp" aria-label="Approval status: '+esc(receipt.status??'not recorded')+', no automatic merge">'+
    esc((receipt.status??'NO RECEIPT').toUpperCase())+'<small>no auto-merge</small></div></div>';

  // The one-screen handover. The hook only shows when the three arms actually support it.
  const found=Boolean(before.arm?.decision?.leak&&control.arm?.decision?.flat&&after.arm?.decision?.flat);
  const cutOff=(optional(db,'segments')??[]).some(s=>s.status==='interrupted'&&s.rows===0);
  const wrong=[
    cutOff?'An earlier launch was cut off before it counted a single sample. Its empty segment is kept.':null,
    trace.some(e=>e.detail==='resume')?'The run was started again and resumed from its Omega checkpoint.':null,
    // night01 predates the red team; see docs/judge-report.md.
    meta.id==='night01'?'Later red-team testing found a hole in our own verifier, now closed. This night ran before the fix; its guard still passes.':null,
    control.errors||after.errors?'The control or repaired arm had requests timed out at the 450 ms deadline. Do not trust this result yet.':null,
  ].filter(Boolean);
  const handover=cycles?'<section class="card"><p class="kicker">Morning handover · '+esc((receipt.status??'no receipt').toUpperCase())+'</p>'+
    '<h2 class="big-line">'+(found?'Good morning. We found where your sockets went.':'Good morning. No clean answer yet.')+'</h2>'+
    (note?'<p class="fine">'+esc(note)+'</p>':'')+
    '<div class="scroll"><table><thead><tr><th>Arm</th><th>Peak busy</th><th>Timed out at 450 ms</th></tr></thead><tbody>'+
    arms.filter(a=>a.rows.length).map(a=>'<tr><td>'+ARM_META[a.phase].name+'</td><td>'+a.peakBusy+' / '+(slots??'?')+'</td><td>'+a.errors+'</td></tr>').join('')+
    '</tbody></table></div><p><strong>What went wrong</strong></p>'+
    list(wrong.length?wrong:['Nothing recorded in the trace. That is not proof that nothing happened.'])+
    '<p><strong>Your one decision:</strong> '+(good&&fix.source?'review <code>'+esc(fix.source)+'</code>':'hold the change and read the trace')+
    (receipt.merge===false?'. Nothing was merged.':'.')+'</p>'+
    '<p class="fine">Cancellations are replayed much faster than real life, on one machine. This does not predict when production would fail. Estimated model cost: '+esc(cost)+'.</p></section>':'';

  const html='<!doctype html><html lang="en"><head><meta charset="utf-8">'+
  '<meta name="viewport" content="width=device-width,initial-scale=1">'+
  '<meta name="color-scheme" content="dark"><title>Slow Burn — Morning Report · '+esc(meta.id??'run')+'</title>'+
  '<style>'+CSS+'</style></head><body>'+
  '<a class="skip" href="#main">Skip to report</a>'+
  '<header class="topbar"><div class="brand"><span class="ember" aria-hidden="true"></span>SLOW&nbsp;BURN</div>'+
  '<div class="top-meta">Morning Report · '+(night?'Overnight run':'Accelerated mini replay — not an overnight run')+'</div>'+
  '<div class="top-meta mono">'+esc(meta.id??'')+(runDate?' · '+runDate:'')+'</div></header>'+
  '<main id="main">'+handover+
  '<div class="hero"><div class="hero-main"><p class="kicker">'+(night?'Overnight incident report':'Accelerated incident replay')+
  (spanMin!=null?' · '+fmt(spanMin,1)+' min between first and last measured sample':'')+' · one local httpxy service</p>'+
  '<h1>'+(meta.crewMode==='dry-run'?'Dry-run only. ':'')+headline+'</h1><div class="summary">'+summaryBits.map(s=>'<p>'+s+'</p>').join('')+'</div></div>'+
  '<aside class="hero-side" aria-label="Headline numbers">'+stats+'</aside></div>'+
  decisionBody+
  '<div class="arms" aria-label="Three-arm comparison">'+arms.map(armCard).join('')+'</div>'+
  section('04','The burn, charted',chartsBody,'synchronised scrubber')+
  '<div class="duo">'+section('05','Latency percentiles',latencyBody)+section('06','Time to exhaustion',forecastBody,'projection, labelled')+'</div>'+
  '<div class="duo">'+section('07','Root cause',rootBody)+section('08','The rejected workaround',workaroundBody)+'</div>'+
  section('09','Before / after',codeBody)+
  '<div class="duo">'+section('10','Regression evidence',regressionBody)+section('11','SonarQube verdict',sonarBody)+'</div>'+
  section('12','Incident timeline',timelineBody,'from trace.jsonl')+
  '<div class="duo">'+section('13','The crew’s night',crewBody)+section('14','Agent activity &amp; recovery',recoveryBody)+'</div>'+
  '<div class="duo">'+section('15','What went wrong tonight',list(wentWrong(db,{arms:arms.map(a=>a.arm??{decision:{}}),data:arms.map(a=>a.rows),cost:costForProblems,pull})))+
  section('16','Needs your attention',list(attention(db,{meta:{...meta,id:meta.id??'run'},good,pull})))+'</div>'+
  '<div class="duo">'+section('17','Model usage',usageBody)+section('18','What this run can’t tell you',list(uncertainties))+'</div>'+
  section('19','Evidence',evidenceBody,'relative links, offline')+
  '<p class="light"><em>'+lightLine(good,trace.some(e=>e.detail==='resume'))+'</em></p>'+
  '<p class="fine"><strong>Traffic.</strong> Seed '+(meta.seed??'—')+', one trigger per five normal requests, '+(meta.policy?.interval??'—')+
  ' ms nominal cycles. First '+(meta.policy?.warmup??'—')+' cycles excluded as warmup. Local upstream idle timeout '+(night?'3 h':'60 s')+
  '. Three increasing batches follow the trigger phase. Client deadline 450 ms. Direct upstream: '+
  (arms.every(a=>!a.arm||a.arm.decision?.upstream)?'healthy in every measured arm':'inconclusive')+'.</p>'+
  '<footer>Node '+esc(meta.node??'—')+' · '+esc(meta.os??'—')+' · httpxy '+esc(String(meta.httpxy??'—').slice(0,12))+'…<br>'+
  'Lock SHA-256 '+esc(meta.lock??'—')+'<br>Run commit '+esc(meta.revision??'—')+(meta.dirty?' (development changes present — not submission evidence)':'')+
  ' · '+usageRows.length+' model turn'+(usageRows.length===1?'':'s')+' recorded'+
  (detective?' · detective hypothesis: '+esc(detective.hypothesis??'—'):'')+
  '<br>Generated offline from the evidence in this folder. No external requests were made to render it.</footer>'+
  '</main><script>'+SCRUB_JS.replace('/*DATA*/',()=>JSON.stringify(scrubData).replaceAll('<','\\u003c'))+'</script></body></html>';
  db.save('morning.html',html);
}
