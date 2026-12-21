// The model ranks only these fixed explanations; it cannot supply executable work.
export const hypotheses=['unsettled-middleware','other','none','unknown'];

export function checkH3Rank(text){
  let value;
  try{value=JSON.parse(text);}catch{throw Error('Rank must be JSON');}
  if(!value||Array.isArray(value)||typeof value!=='object'||
    Object.keys(value).sort((a,b)=>a<b?-1:a>b?1:0).join()!=='confidence,evidence,ranking'||
    !Array.isArray(value.ranking)||!value.ranking.length||value.ranking.length>hypotheses.length||
    !value.ranking.every(h=>hypotheses.includes(h))||new Set(value.ranking).size!==value.ranking.length||
    !Array.isArray(value.evidence)||value.evidence.length>6||
    !value.evidence.every(e=>typeof e==='string'&&e.length<=200)||
    !['high','medium','low'].includes(value.confidence))throw Error('Invalid h3 rank');
  return value;
}

export function h3RankPrompt(evidence){
  return 'Rank the explanations for this local h3 middleware reproduction: unsettled-middleware (requests remain unsettled after early disconnect), other, none, unknown. '+
    'Use only the measured control and early-disconnect results. No tools or Markdown. '+
    'Output JSON only: {"ranking":["..."],"evidence":["short measured fact"],"confidence":"high|medium|low"}. Measurements: '+JSON.stringify(evidence);
}

export async function h3Detective(evidence,request){
  try{
    const reply=await request(h3RankPrompt(evidence),checkH3Rank);
    const rank=checkH3Rank(reply.text);
    const {control,original}=evidence;
    const reproduced=control.retained===0&&control.ok===control.count&&original.retained===original.count;
    const proceed=reproduced&&rank.ranking[0]==='unsettled-middleware'&&rank.confidence==='high';
    return {origin:'Tirion',hypothesis:rank.ranking[0],confidence:rank.confidence,
      decision:proceed?'repair':'abstain',model:rank};
  }catch{
    return {origin:'Tirion',hypothesis:'unknown',confidence:'uncertain',decision:'abstain',reason:'Detective unavailable or invalid output'};
  }
}
