import {samples} from './fix.js';
import {percentile} from './metrics.js';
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
// What the SonarQube check on the draft said, in plain words. Only a finished, successful check reads as a pass.
export function gateLine(pull){
  const gate=pull?.gate;
  if(!gate)return '';
  const link=gate.url?' <a href="'+esc(gate.url)+'">See the check</a>.':'';
  if(gate.status==='passed')return ' SonarQube passed on the draft, so it is marked ready for your review. Merging stays with you.'+link;
  if(gate.status==='failed')return ' SonarQube did not pass on the draft ('+esc(gate.conclusion)+'), so it stays a draft.'+link;
  return ' SonarQube had not finished on the draft when the crew stopped waiting, so it stays a draft.';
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
  '*{box-sizing:border-box}body{margin:auto;max-width:1150px;padding:3%;font:16px/1.5 system-ui,sans-serif;color:#142c40}header{background:#10283b;color:#fff;padding:26px;border-top:6px solid #ffbc5a}small{font:13px monospace;letter-spacing:1px;color:#ffca75}h1{font:38px Georgia,serif;margin:13px 0}h2{font-size:18px}main{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}article{border:1px solid #c5d2de;padding:0 15px}svg{width:100%}b{font-size:13px}section{background:#eaf2f5;padding:12px 20px;margin-top:14px}p{margin:10px 0}code,footer{overflow-wrap:anywhere}footer{font:12px/1.45 monospace;margin-top:12px}a{color:#005780}@media(max-width:760px){main{grid-template-columns:1fr}}@page{size:A4 landscape;margin:9mm}@media print{body{font-size:11px;padding:0}header{padding:12px}h1{font-size:24px}svg{height:120px}h2{font-size:14px}footer,small,b{font-size:10px}section{margin-top:6px;padding:6px}header,section{print-color-adjust:exact}}'+
  '</style><header><small>SLOW BURN / '+(night?'OVERNIGHT':'ACCELERATED MINI')+' / '+esc(meta.id)+'</small><h1>'+
  (good?'The proxy recovered. Review the guard.':esc(receipt.status))+'</h1>One local httpxy service · '+actualMinutes.toFixed(1)+' min between measured samples · '+esc(fix.mode)+' · '+cost+' estimated model usage</header>'+
  '<p><strong style="color:#0069a2">Solid · busy sockets, left axis</strong> &nbsp; <strong style="color:#af5000">Dashed · queue peak, right axis</strong> &nbsp; Direct upstream: '+(arms.every(a=>a.decision.upstream)?'healthy':'inconclusive')+'</p><main>'+
  arms.map((a,i)=>panel(labels[i],a,data[i],meta.policy.slots,ceiling)).join('')+'</main>'+
  '<section><strong>Human decision</strong> · '+(good?'Review this one-line proposal. No automatic merge.':'Hold the change and inspect the trace.')+
  (pr?' <a href="'+esc(pr)+'">Inspect the draft PR</a>':' No draft linked.')+gateLine(pull)+
  '<p><code>'+esc(fix.source??'No validated candidate')+'</code></p>'+
  (good?'Same lifecycle test failed before and passed after. ':'')+'Main gate covers the repository. Candidate approval is separate.</section>'+
  '<p><strong>Scout</strong> · '+scout.hits+'/'+scout.flags+' flagged lines matched labels across four fixtures. Control alarms: '+falseAlarms+'/1. This sample cannot establish production accuracy.</p>'+
  '<p><strong>Traffic</strong> · Seed '+meta.seed+', one trigger per five normal requests, '+meta.policy.interval+' ms nominal cycles. First '+meta.policy.warmup+' excluded. Local upstream idle timeout '+(night?'3 h':'60 s')+'. Three increasing batches follow the trigger phase. Client deadline 450 ms.</p>'+
  '<footer>Node '+meta.node+' · '+esc(meta.os)+' · httpxy '+meta.httpxy+'<br>Lock SHA-256 '+meta.lock+'<br>Run commit '+meta.revision+(meta.dirty?' (development changes present)':'')+' · '+costs.length+' model turns reserved · '+esc(get('detective').hypothesis)+'</footer></html>';
  db.save('morning.html',html);
}
