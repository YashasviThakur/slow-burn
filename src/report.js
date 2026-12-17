import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';

export function report(dir,review) {
  const raw = readFileSync(join(dir,'summary.json'),'utf8');
  const trace = readFileSync(join(dir,'trace.jsonl'),'utf8').trim().split('\n').flatMap(line=>{
    try {return [JSON.parse(line)];} catch {return [];}
  });
  const digest = createHash('sha256').update(raw).digest('hex');
  const data = JSON.stringify({...JSON.parse(raw),trace,digest,review}).replaceAll('<','\\u003c');
  const template = readFileSync(new URL('./report.html',import.meta.url),'utf8');
  writeFileSync(join(dir,'morning.html'),template.replace('/*DATA*/',()=>data));
}

