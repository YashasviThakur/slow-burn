import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {verify,render} from '../proof/h3.js';
import {openLessons} from '../proof/memory.js';

test('the h3 leak reproduces and only a correct guard passes verification',{timeout:120000},async()=>{
  assert.ok((await verify('')).results[0].observed.retained===10,'unguarded middleware never settles');
  assert.equal((await verify('if (res.destroyed) return;')).passed,true);
  assert.equal((await verify('if (res.writableEnded) return;')).passed,false,'does not release a gone client');
  assert.equal((await verify('if (req.complete) return;')).passed,false,'would skip live requests');
  assert.equal(render('if (res.destroyed) return;'),'if (res.destroyed) return next();');
});

test('rejected guards are recalled per target and tampering is refused',()=>{
  const dir=mkdtempSync(join(tmpdir(),'sb-mem-')),file=join(dir,'lessons.jsonl');
  const first=openLessons(file);
  first.remember({target:'h3',guard:'if (req.destroyed) return;',visibleFailed:1,heldoutFailed:1});
  first.remember({target:'h3',guard:'if (req.destroyed) return;',visibleFailed:1,heldoutFailed:1});
  first.close();
  const later=openLessons(file);
  assert.deepEqual(later.recall('h3').map(l=>l.guard),['if (req.destroyed) return;']);
  assert.deepEqual(later.recall('httpxy'),[]);
  later.close();
  writeFileSync(file,readFileSync(file,'utf8').replaceAll('req.destroyed','res.destroyed'));
  assert.throws(()=>openLessons(file).recall('h3'));
  rmSync(dir,{recursive:true,force:true});
});

test('a guard remembered as rejected is not verified again',{timeout:120000},async()=>{
  const dir=mkdtempSync(join(tmpdir(),'sb-mem-')),file=join(dir,'lessons.jsonl'),id='h3recall-'+process.pid;
  const lessons=openLessons(file);
  lessons.remember({target:'h3',guard:'if (res.destroyed) return;',visibleFailed:0,heldoutFailed:1});
  lessons.close();
  rmSync('runs/'+id,{recursive:true,force:true});
  await assert.rejects(promisify(execFile)(process.execPath,['proof/h3-run.js',id,'--memory',file],{timeout:100000}));
  const handoff=JSON.parse(readFileSync('runs/'+id+'/handoff.json','utf8'));
  assert.equal(handoff.status,'found, not fixed');
  assert.equal(handoff.recalledLessons,1);
  assert.match(readFileSync('runs/'+id+'/trace.jsonl','utf8'),/already rejected/);
  rmSync('runs/'+id,{recursive:true,force:true});
  rmSync(dir,{recursive:true,force:true});
});

test('the h3 pipeline runs through the Omega crew to human review',{timeout:180000},async()=>{
  const id='h3test-'+process.pid;
  rmSync('runs/'+id,{recursive:true,force:true});
  await promisify(execFile)(process.execPath,['proof/h3-run.js',id],{timeout:170000});
  const handoff=JSON.parse(readFileSync('runs/'+id+'/handoff.json','utf8'));
  assert.deepEqual(handoff.retained,{control:0,original:20,repaired:0});
  assert.equal(handoff.status,'human review');
  assert.equal(handoff.merge,false);
  rmSync('runs/'+id,{recursive:true,force:true});
});
