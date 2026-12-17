// Process-level crash drill. One offline proof run is killed with SIGKILL four times, at four
// different points, with corrupted workflow state and a corrupted stage file in between, and a
// duplicate launch while it runs. It must still finish with exactly one approval, without
// repeating finished work, and with every interrupted measurement segment identifiable.
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {readFileSync,writeFileSync,readdirSync,rmSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import assert from 'node:assert/strict';

const root=fileURLToPath(new URL('..',import.meta.url));
const sha=f=>createHash('sha256').update(readFileSync(f)).digest('hex');

test('kills at four points, corrupted state and a duplicate launch still give one honest approval',{timeout:420000},async t=>{
  const id='crash-'+process.pid;
  const dir=join(root,'runs',id);
  const file=name=>join(dir,name);
  rmSync(dir,{recursive:true,force:true});
  const live=new Set();
  t.after(()=>{for(const p of live)if(p.exitCode===null)p.kill('SIGKILL');});
  function start(){
    const p=spawn(process.execPath,['--expose-gc','proof/run.js',id],{cwd:root,stdio:['ignore','pipe','pipe']});
    live.add(p);
    p.output='';
    p.stdout.on('data',d=>{p.output+=d;});
    p.stderr.on('data',d=>{p.output+=d;});
    return p;
  }
  // Run until `marker` has appeared `count` times in this process's output, wait `delay`, kill.
  async function killAt(marker,{delay=0,count=1}={}){
    const p=start();
    await new Promise((resolve,reject)=>{
      const check=()=>{
        if(p.output.split(marker).length-1>=count){p.stdout.off('data',check);setTimeout(resolve,delay);}
      };
      p.stdout.on('data',check);
      p.once('exit',code=>reject(Error('exited '+code+' before '+marker+'\n'+p.output.slice(-1500))));
    });
    p.removeAllListeners('exit');
    p.kill('SIGKILL');
    await once(p,'exit');
    return p;
  }

  // 1. During the control measurement, after at least one row is on disk.
  await killAt('control new segment',{delay:2500});
  // 2. Right after a candidate is staged, before the Verifier starts.
  await killAt('fixer candidate staged');
  const proposal=readFileSync(file('proposal-1.json'),'utf8');
  const staged=sha(file('candidate.js'));
  // Corrupt the workflow checkpoint, the journal and a finished stage file, as a torn write would.
  for(const name of ['checkpoint.json','omega.json','detective.json'])
    if(existsSync(file(name)))writeFileSync(file(name),readFileSync(file(name),'utf8').slice(0,20));
  // 3. During verification: the resume re-stages the same candidate, then the Verifier runs.
  await killAt('fixer candidate staged',{delay:1200});
  assert.equal(existsSync(file('fixer.json')),false,'the third kill must land inside the Fixer and Verifier turn');
  // 4. During the after measurement.
  await killAt('after new segment',{delay:2500});

  // Resume, and start a duplicate while it holds the lock.
  const final=start();
  await new Promise(r=>{const c=()=>{if(final.output.includes('omega')){final.stdout.off('data',c);r();}};final.stdout.on('data',c);});
  const duplicate=start();
  const [dupCode]=await once(duplicate,'exit');
  assert.notEqual(dupCode,0);
  assert.match(duplicate.output,/Already running/);
  const [code]=await once(final,'exit');
  assert.equal(code,0,final.output.slice(-2000));

  const read=name=>JSON.parse(readFileSync(file(name),'utf8'));
  const events=readFileSync(file('trace.jsonl'),'utf8').trim().split('\n').map(l=>JSON.parse(l));
  const completed=stage=>events.filter(e=>e.stage===stage&&e.detail==='complete').length;
  for(const stage of ['scout','control','before','fixer','after','handoff'])
    assert.equal(completed(stage),1,stage+' completed more than once');
  // The Detective ran twice only because its file was corrupted, and that is on the record.
  assert.equal(completed('detective'),2);
  assert.ok(events.some(e=>e.detail.startsWith('quarantined unreadable detective.json')));
  assert.ok(events.some(e=>e.detail.includes('restarting from stage files'))||
    events.some(e=>e.detail.startsWith('quarantined unreadable checkpoint.json')));
  assert.ok(readdirSync(dir).some(f=>f.startsWith('detective.json.corrupt-')),'corrupt file kept, not deleted');

  // The Fixer's proposal was made once and reused; the staged candidate is the same bytes.
  assert.equal(readFileSync(file('proposal-1.json'),'utf8'),proposal);
  assert.equal(sha(file('candidate.js')),staged);
  assert.equal(read('verify-1.json').passed,true);
  assert.equal(existsSync(file('proposal-2.json')),false);

  // Interrupted segments stay identifiable, and only complete ones are used.
  const segments=read('segments.json');
  const by=(phase,status)=>segments.filter(s=>s.phase===phase&&s.status===status).length;
  assert.equal(by('control','interrupted'),1);
  assert.equal(by('control','complete'),1);
  assert.equal(by('after','interrupted'),1);
  assert.equal(by('after','complete'),1);
  assert.equal(by('before','complete'),1);
  assert.equal(segments.filter(s=>s.status==='open').length,0);
  assert.equal(read('control.json').file,segments.find(s=>s.phase==='control'&&s.status==='complete').file);

  // The load generator and the target are separate processes in every measured row.
  const rows=readFileSync(file(read('control.json').file),'utf8').trim().split('\n').map(l=>JSON.parse(l));
  assert.ok(rows.every(r=>r.generator.pid!==r.resources.pid&&r.generator.pid>0));
  // Exactly one approval, bound to the evidence on disk now, and never a merge.
  const approval=read('approval.json');
  assert.equal(approval.status,'human review');
  assert.equal(approval.merge,false);
  for(const [name,digest] of Object.entries(approval.inputs))assert.equal(sha(file(name)),digest,name);
  assert.equal(existsSync(file('owner.json')),false,'lock released');
  rmSync(dir,{recursive:true,force:true});
});
