import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {exportRun,secretIn} from '../proof/export.js';

function fakeRun(files){
  const root=mkdtempSync(join(tmpdir(),'slow-burn-export-'));
  const from=join(root,'runs'),to=join(root,'evidence');
  for(const [name,text] of Object.entries(files)){
    mkdirSync(join(from,'night01',name,'..'),{recursive:true});
    writeFileSync(join(from,'night01',name),text);
  }
  return {from,to};
}

test('a finished run is copied into evidence with a manifest of every file',()=>{
  const {from,to}=fakeRun({'meta.json':'{"id":"night01","profile":"night"}','handoff.json':'{"status":"human review"}',
    'trace.jsonl':'{"stage":"omega"}\n','crew/memory/events.jsonl':'{}\n','owner.json':'{"pid":1}','meta.json.tmp':'x'});
  const result=exportRun('night01',{from,to,env:{}});
  assert.equal(result.files,4);
  const manifest=JSON.parse(readFileSync(join(to,'night01','MANIFEST.json'),'utf8'));
  assert.deepEqual(manifest.files.map(f=>f.name),['crew/memory/events.jsonl','handoff.json','meta.json','trace.jsonl']);
  assert.equal(manifest.handoff.status,'human review');
  assert.equal(manifest.files[0].sha256.length,64);
  assert.ok(existsSync(join(to,'night01','crew/memory/events.jsonl')));
  assert.ok(!existsSync(join(to,'night01','owner.json')));
  assert.throws(()=>exportRun('night01',{from,to,env:{}}),/already exists/);
  assert.equal(exportRun('night01',{from,to,env:{},replace:true}).files,4);
});

test('the export stops before copying anything that looks like a credential',()=>{
  const {from,to}=fakeRun({'meta.json':'{}','trace.jsonl':'token value-of-the-scanner-123'});
  assert.throws(()=>exportRun('night01',{from,to,env:{SONAR_TOKEN:'value-of-the-scanner-123'}}),/trace\.jsonl looks like it holds a credential/);
  assert.ok(!existsSync(join(to,'night01')));
  assert.ok(secretIn('auth: Bearer abcdefghijklmnopqrstuvwxyz0123',{}));
  assert.ok(!secretIn('{"tokens":0,"costUsd":0}',{}));
});

test('only real Slow Burn runs can be exported',()=>{
  const {from,to}=fakeRun({'notes.txt':'hello'});
  assert.throws(()=>exportRun('night01',{from,to}),/not a Slow Burn run/);
  assert.throws(()=>exportRun('../x',{from,to}),/Invalid run ID/);
  assert.throws(()=>exportRun('missing',{from,to}),/No run named/);
});

test('the screen also flags private machine paths and common token shapes',()=>{
  assert.ok(secretIn('{"path":"D:/SlowBurnTools/tirion/tirion.exe"}',{}));
  assert.ok(secretIn('{"path":"C:\\\\Users\\\\someone\\\\slow-burn"}',{}));
  assert.ok(secretIn('log at /Users/someone/slow-burn/runs/x',{}));
  assert.ok(secretIn('log at /home/someone/slow-burn/runs/x',{}));
  assert.ok(secretIn('key AKIAIOSFODNN7EXAMPLE here',{}));
  assert.ok(secretIn('token xoxb-1234567890-abcdefghij',{}));
  assert.ok(!secretIn('see https://github.com/YashasviThakur/slow-burn/pull/1',{}));
  assert.ok(!secretIn('{"busy":6,"queue":35,"sha256":"'+'a'.repeat(64)+'"}',{}));
});

test('export refuses to overwrite existing evidence without explicit replace',()=>{
  const {from,to}=fakeRun({'meta.json':'{"id":"night01"}'});
  exportRun('night01',{from,to,env:{}});
  assert.throws(()=>exportRun('night01',{from,to,env:{}}),/already exists.*--replace/);
});

test('only Omega\'s hash-chained promotion log may be omitted for a private path, with its hash recorded',()=>{
  const log='{"cwd":"C:\\\\Users\\\\someone\\\\AppData\\\\Local\\\\Temp\\\\omega-sbx-x"}\n';
  const {from,to}=fakeRun({'meta.json':'{}','crew/promotion/decisions.jsonl':log});
  const r=exportRun('night01',{from,to,env:{}});
  assert.equal(r.files,1);
  const m=JSON.parse(readFileSync(join(to,'night01','MANIFEST.json'),'utf8'));
  assert.deepEqual(m.omitted.map(o=>o.name),['crew/promotion/decisions.jsonl']);
  assert.equal(m.omitted[0].sha256.length,64);
  assert.ok(!existsSync(join(to,'night01','crew/promotion/decisions.jsonl')));
  const bad=fakeRun({'meta.json':'{}','crew/promotion/decisions.jsonl':log+'token ghp_'+'a'.repeat(30)});
  assert.throws(()=>exportRun('night01',{...bad,env:{}}),/decisions\.jsonl looks like/);
  const other=fakeRun({'meta.json':'{}','trace.jsonl':log});
  assert.throws(()=>exportRun('night01',{...other,env:{}}),/trace\.jsonl looks like/);
});

test('night03 rehearsal cannot become evidence through manual export',()=>{
  const {from,to}=fakeRun({'meta.json':JSON.stringify({crewMode:'dry-run'})});
  assert.throws(()=>exportRun('night01',{from,to}),/dry-run/);
  assert.equal(existsSync(to),false);
});
