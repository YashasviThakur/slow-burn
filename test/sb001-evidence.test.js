import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync,readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const base=new URL('../evidence/sb001-bbfe3af3/',import.meta.url);
const read=name=>readFileSync(new URL(name,base));
const json=name=>JSON.parse(read(name));
const hash=name=>createHash('sha256').update(read(name)).digest('hex');
const sha='bbfe3af33f45c095e821931e1d53f3757cbfa8e4';
const meta=json('poll.json');
const run=json('workflow.json');

test('the published SB001 files match the manifest',()=>{
  const files=readdirSync(base).filter(name=>name!=='SHA256SUMS').sort((a,b)=>a<b?-1:a>b?1:0);
  const expected=files.map(name=>hash(name)+'  '+name).join('\n')+'\n';
  assert.equal(read('SHA256SUMS').toString(),expected);
});

test('both Sonar projects and both poll snapshots match the measured revision',()=>{
  assert.equal(run.databaseId,50801897060);
  assert.equal(json('analysis.json').key,'3cae6080-4136-4175-aa79-87d20443dbb2');
  assert.equal(json('analysis.json').revision,sha);
  assert.equal(json('ci-gate.json').projectStatus.status,'OK');
  assert.equal(run.headSha,sha);
  assert.equal(run.headBranch,'master');
  assert.equal(run.conclusion,'success');
  assert.equal(meta.revision,sha);
  assert.equal(meta.project,'yashasvithakur_slow-burn-ci');
  assert.equal(meta.sonarBranch,'master');
  assert.equal(meta.fixtureHash,hash('fixture.txt'));
  assert.equal(json('automatic-gate.json').commit.sha,sha);
  assert.equal(json('automatic-gate.json').status.qualityGateStatus,'OK');
  for(const [i,name] of ['branch-before.json','branch-after.json'].entries()){
    assert.equal(hash(name),meta.branches[i]);
    const mains=json(name).branches.filter(b=>b.isMain);
    assert.equal(mains.length,1);
    assert.equal(mains[0].name,'master');
    assert.equal(mains[0].commit.sha,sha);
    assert.equal(mains[0].status.qualityGateStatus,'OK');
  }
});

test('SB001 connects the public finding to the Tirion response',()=>{
  const issues=meta.pages.flatMap((digest,i)=>{
    const file='page-'+(i+1)+'.json';
    assert.equal(hash(file),digest);
    assert.equal(json(file).paging.pageIndex,i+1);
    return json(file).issues;
  });
  assert.equal(issues.length,json('page-1.json').paging.total);
  const found=issues.filter(i=>i.rule==='external_slow-burn:SB001'&&i.component===meta.project+':fixtures/forward.js'&&i.line===3);
  assert.equal(found.length,1);
  assert.equal(found[0].key,'AaKVDHdVJ7EgO8WE2XYo');
  assert.equal(found[0].status,'OPEN');
  assert.ok(read('prompt.txt').toString().includes(found[0].key));
  assert.equal(hash('prompt.txt'),json('try1.reserved.json').promptHash);
  assert.equal(read('proposal.json').toString(),json('try1.turn.json').text);
});

test('Omega promoted the recorded guard after both regressions and all eight lifecycle checks',()=>{
  const staged=json('staged.json'),report=json('verification.json'),receipt=json('verifier.omega.json');
  assert.equal(staged.original,meta.fixtureHash);
  assert.equal(hash('candidate.txt'),staged.candidate);
  assert.equal(report.source,staged.source);
  assert.equal(report.passed,true);
  assert.deepEqual(report.checks,[{id:'frozen-regression',oldPass:false,newPass:true},{id:'fixer-case',caseOld:false,caseNew:true}]);
  assert.equal(report.lifecycle.passed,true);
  assert.equal(report.lifecycle.total,report.lifecycle.results.length);
  assert.equal(report.lifecycle.total,8);
  assert.equal(report.lifecycle.results.filter(r=>!r.visible).length,6);
  assert.ok(report.lifecycle.results.every(r=>r.passed));
  assert.equal(report.lifecycle.visibleFailed+report.lifecycle.heldoutFailed,0);
  assert.ok(receipt.receipts.some(r=>r.status==='passed')&&receipt.promotions.includes('promote'));
  assert.equal(report.source,'if (res.destroyed || res.writableEnded || res.closed) return;');
  assert.equal(json('proposal.json').guard,report.source);
  const lines=read('fixture.txt').toString().split('\n');
  lines.splice(staged.line-1,0,'  '+report.source);
  assert.equal(lines.join('\n'),read('candidate.txt').toString());
  assert.equal(read('example.txt').toString().includes(report.source),true);
  assert.deepEqual(json('proposal.json').case,staged.case);
});
