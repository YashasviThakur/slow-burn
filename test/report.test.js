import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdtempSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {runInNewContext} from 'node:vm';
import {report} from '../src/report.js';

test('offline report binds scrubber to measured values and flags incomplete evidence',()=>{
  const dir=mkdtempSync(join(tmpdir(),'slow-burn-'));
  const result={samples:[1,2,3,4].map(busy=>({busy})),normal:'ok',maxSockets:4,residual:4};
  const safe={...result,samples:result.samples.map(()=>({busy:0})),residual:0};
  writeFileSync(join(dir,'summary.json'),JSON.stringify({id:'demo',confirmed:false,results:[result,result,safe,safe]}));
  writeFileSync(join(dir,'trace.jsonl'),JSON.stringify({stage:'omega',detail:'resume',time:'00:00'}));
  report(dir);
  const html=readFileSync(join(dir,'morning.html'),'utf8');
  for (const [id,label] of [['headline','Report headline'],['source','Proposed guard source'],['control','Control result'],['decision','Review decision']]) {
    assert.ok(html.includes(`id="${id}"><span class="sr-only">${label}</span>`));
  }
  const nodes={};
  const document={getElementById(id){
    return nodes[id]??={value:4,insertRow:()=>({insertCell:()=>({}),lastChild:{style:{}}})};
  }};
  runInNewContext(html.split('<script>')[1].split('</script>')[0],{document});
  assert.match(nodes.headline.textContent,/incomplete/);
  assert.match(nodes.before.textContent,/4 busy/);
  assert.match(nodes.recovery.textContent,/resumed/);
  nodes.scrub.value=2;
  nodes.scrub.oninput();
  assert.match(nodes.before.textContent,/2 busy/);
  assert.match(nodes.after.textContent,/0 busy/);
  assert.equal(nodes.hash.textContent.length,64);
});
