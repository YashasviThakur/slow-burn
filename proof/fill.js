// Night preflight: does the full 256-slot pool really fill on this machine?
// Runs only the unrepaired arm at night size with a short interval (about two minutes),
// plus quick checks of what the real night run will refuse. No model calls.
import {readFileSync} from 'node:fs';
import {environment,plan,store,git} from './store.js';
import {measure} from './measure.js';
import {limits} from './metrics.js';
import {binary} from '../src/binaries.js';

const id=process.argv[2]??'fill-'+Date.now();
const checks=[];
const check=(name,ok,detail)=>{checks.push({name,ok,detail});console.log((ok?'ok   ':'FAIL ')+name+(detail?': '+detail:''));};

const meta=environment('fill');
check('Node for the night run',meta.nodeMatchesPlan,process.version+(meta.nodeMatchesPlan?'':' (night needs '+plan.node+')'));
check('Clean checkout',!meta.dirty,meta.dirty?'commit or stash changes before the night run':'');
const fd=limits();
const need=plan.profiles.night.slots*2+128;
check('File descriptor limit',!fd.soft||fd.soft>=need,(fd.soft??'not reported')+' (need '+need+')');
let tirion='';
try{tirion=binary('tirion');}catch(error){tirion=error.message;}
check('Tirion found',!tirion.startsWith('Missing'),tirion);

const db=store(id);
db.save('meta.json',{...meta,id,profile:'fill',policy:plan.profiles.fill,head:git('rev-parse','HEAD')});
const started=Date.now();
const {file,decision}=await measure(db,'before','fill');
const rows=readFileSync(db.file(file),'utf8').trim().split('\n').map(line=>JSON.parse(line));
const busy=Math.max(...rows.map(r=>r.busy)),queued=Math.max(...rows.map(r=>r.queued));
check('Pool filled to '+plan.profiles.fill.slots+' and requests queued',decision.leak&&busy===plan.profiles.fill.slots,
  'busy '+busy+', queued '+queued+', slope '+decision.slope.toFixed(2)+', r2 '+decision.r2.toFixed(3)+', '+Math.round((Date.now()-started)/1000)+' s');
db.save('preflight.json',{schema:2,id,checks,decision});
const failed=checks.filter(c=>!c.ok).map(c=>c.name);
console.log(failed.length?'Not ready: '+failed.join(', '):'Ready for the night run');
process.exitCode=failed.length?1:0;
