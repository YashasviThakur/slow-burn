import {PerformanceObserver,monitorEventLoopDelay} from 'node:perf_hooks';
import {readFileSync,readdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';

export function percentile(values,p){
  if(!values.length)return null;
  return [...values].sort((a,b)=>a-b)[Math.ceil(p*values.length)-1];
}
export function limits(){
  if(process.platform==='win32')return {type:'Windows process handles',soft:null};
  if(process.platform==='linux'){
    const soft=readFileSync('/proc/self/limits','utf8').match(/Max open files\s+(\d+)/)?.[1];
    return {type:'RLIMIT_NOFILE',soft:Number(soft)||null};
  }
  return {type:'unsupported',soft:null};
}
// Absolute path and a fixed PATH, so nothing on the caller's PATH can stand in for PowerShell.
const POWERSHELL='C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe';
export function descriptors(){
  if(process.platform==='linux')return readdirSync('/proc/self/fd').length;
  if(process.platform==='win32'){
    try{
      return Number(execFileSync(POWERSHELL,
        ['-NoProfile','-NonInteractive','-Command','(Get-Process -Id '+process.pid+').HandleCount'],
        {encoding:'utf8',windowsHide:true,timeout:5000,env:{...process.env,PATH:'C:\\Windows\\System32'}}).trim())||null;
    }catch{return null;}
  }
  return null;
}
export function meter(){
  const lag=monitorEventLoopDelay({resolution:10});
  lag.enable();
  let pause=0;
  const observer=new PerformanceObserver(list=>{
    for(const item of list.getEntries())pause+=item.duration;
  });
  observer.observe({entryTypes:['gc']});
  return async (measureFiles=false)=>{
    global.gc?.();
    await new Promise(resolve=>setImmediate(resolve));
    const result={pid:process.pid,descriptors:measureFiles?descriptors():null,
      tcp:process.getActiveResourcesInfo().filter(s=>s.includes('TCP')).length,
      heapAfterGc:global.gc?process.memoryUsage().heapUsed:null,
      gcPauseMs:+pause.toFixed(2),loopP95Ms:+(lag.percentile(95)/1e6).toFixed(2)};
    lag.reset();
    pause=0;
    return result;
  };
}
