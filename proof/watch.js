import {plan} from './store.js';
export function trend(values){
  const n=values.length;
  if(n<3)return {slope:0,r2:0};
  const mean=values.reduce((a,b)=>a+b,0)/n;
  let xx=0,xy=0,yy=0;
  values.forEach((v,i)=>{
    const x=i-(n-1)/2,y=v-mean;
    xx+=x*x;xy+=x*y;yy+=y*y;
  });
  return {slope:xy/xx,r2:yy?xy*xy/(xx*yy):0};
}
export function watch(rows,profile){
  const {slots}=plan.profiles[profile];
  const measured=rows.filter(r=>!r.warmup);
  const series=measured.slice(0,slots).map(r=>r.busy);
  const {slope,r2}=trend(series);
  const tail=measured.slice(slots);
  const upstream=rows.every(r=>r.direct==='ok');
  const matched=series.length===slots && tail.length===plan.postCap;
  const leak=matched && upstream && slope>=plan.minimumSlope && r2>=plan.minimumR2 &&
    series.at(-1)>=slots*plan.minFraction && tail.every(r=>r.peak>0 && r.errors>0);
  const flat=matched && upstream && !unsettled(rows).length;
  return {slope,r2,leak,flat,upstream,matched};
}
// The cycles that kept an arm from being flat, so a failed comparison can be read, not guessed.
// Kept out of the decision itself, which recorded evidence must recompute byte for byte.
export function unsettled(rows,limit=5){
  return rows.filter(r=>r.errors || r.busy || r.queued || r.peak).slice(0,limit)
    .map(r=>({i:r.i,warmup:Boolean(r.warmup),errors:r.errors,busy:r.busy,queued:r.queued,peak:r.peak,
      ...(r.failures?{failures:r.failures}:{})}));
}
