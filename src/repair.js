import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {binary} from './binaries.js';

const run = promisify(execFile);
async function ask(prompt) {
  const cwd = mkdtempSync(join(tmpdir(),'slow-burn-worker-'));
  const {stdout} = await run(binary('tirion'),[
    '--deny-tool','*','--access','manual','--prompt-permission-mode','fail-on-ask',
    '--timeout','120','--format','result-json','--prompt',prompt
  ],{cwd,windowsHide:true,timeout:140000,maxBuffer:2000000});
  const response = JSON.parse(stdout);
  if (response.outcome?.status !== 'completed' || !response.final_text) throw Error('Incomplete Tirion turn');
  return {text:response.final_text.trim(),model:response.effective_model};
}

export async function diagnose(base,control) {
  if (base.direct !== 'ok' || base.normal !== 'timeout' || base.residual!==4 ||
      control.normal!=='ok' || control.residual!==4) throw Error('Insufficient evidence for repair');
  const metrics = [base,control].map(r=>({limit:r.maxSockets,normal:r.normal,
    busy:r.samples.map(s=>s.busy),lateDispatches:r.late,direct:r.direct}));
  const result = await ask('As the incident investigator, explain the observed Node proxy failure in two short sentences. '+
    'Client responses were destroyed during middleware before upstream dispatch. Explain why capacity alone is misleading. '+
    'Use only these measured data, no tools. '+JSON.stringify(metrics));
  return {model:result.model,diagnosis:result.text.slice(0,650)};
}

// Parse a deliberately small guard language. Never execute model-supplied JavaScript.
export function predicate(source) {
  const match = /^if \(([a-zA-Z.]+)(?: \|\| ([a-zA-Z.]+))?\) return;$/.exec(source);
  const fields = match?.slice(1).filter(Boolean);
  const allowed = new Map([
    ['res.destroyed',(_,res)=>res.destroyed],
    ['res.writableEnded',(_,res)=>res.writableEnded],
    ['req.destroyed',req=>req.destroyed],
    ['req.complete',req=>req.complete]
  ]);
  if (!fields || source !== 'if ('+fields.join(' || ')+') return;' ||
      !fields.every(field=>allowed.has(field))) throw Error('Unsupported guard');
  return (req,res)=>fields.some(field=>allowed.get(field)(req,res));
}

export function compileGuard(source) {
  const skip = predicate(source);
  if (skip({complete:true,destroyed:true},{destroyed:false,writableEnded:false}) ||
      !skip({complete:true,destroyed:false},{destroyed:true,writableEnded:false})) {
    throw Error('Guard failed the independent response lifecycle test');
  }
  return (proxy,req,res,options)=>skip(req,res) ? undefined : proxy.web(req,res,options);
}

export async function propose(incident) {
  const result = await ask('Repair a Node HTTP proxy middleware. Before return proxy.web(req,res,options); '+
    'insert a minimal one-line JavaScript guard to avoid sending work when the downstream response has closed. '+
    'A completed incoming request can still need a response. Use exactly: if (FIELD) return; or if (FIELD || FIELD) return; '+
    'Fields allowed: req.complete, req.destroyed, res.destroyed, res.writableEnded. Output that single line only, '+
    'no markdown or tools. Investigator observations: '+JSON.stringify(incident.diagnosis));
  compileGuard(result.text);
  return {model:result.model,source:result.text};
}
