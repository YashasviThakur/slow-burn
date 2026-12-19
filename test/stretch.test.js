import test from 'node:test';
import assert from 'node:assert/strict';
import {search,poll,publish,select} from '../proof/sb001.js';
import {decideHour} from '../proof/night03.js';
import {SB001_MESSAGE} from '../proof/sonar.js';
import {GATE,SONAR_APP} from '../proof/draft.js';
import {hash} from '../proof/store.js';

const issue={key:'test-only',component:'unit:fixtures/forward.js',line:3,
  rule:'external_slow-burn:SB001',message:SB001_MESSAGE};
const response=issues=>({ok:true,json:async()=>({issues,total:issues.length})});
test('SB001 requires authentication, paginates and rejects incomplete reads',async()=>{
  await assert.rejects(search('unit',''),/missing/);
  await assert.rejects(search('unit','test',async()=>({ok:false,status:403})),/403/);
  const get=async(url,options)=>{
    assert.equal(options.redirect,'error');
    assert.equal(options.headers.Authorization,'Bearer test');
    const page=new URL(url).searchParams.get('p');
    return {ok:true,json:async()=>({issues:[{page}],paging:{total:2}})};
  };
  assert.deepEqual((await search('unit','test',get)).issues,[{page:'1'},{page:'2'}]);
  await assert.rejects(search('unit','test',async()=>({ok:true,json:async()=>({issues:[],total:1})})),/Incomplete/);
});
test('only a measured SB001 in the frozen fixture is eligible',()=>{
  for(const change of [{rule:'javascript:S1'},{line:1},{component:'unit:example/forward.js'},{message:'wrong'}])
    assert.deepEqual(select([{...issue,...change}],'unit',[]),[]);
});
test('a pending check is retried and completed findings are deduplicated',async()=>{
  const files=new Map();
  const db={save:(k,v)=>files.set(k,structuredClone(v)),read:k=>files.get(k),has:k=>files.has(k),event(){}};
  let calls=0;
  const run=()=>poll(db,'unit','test','sha',{get:async()=>response([issue,issue]),
    fix:async()=>({status:++calls===1?'pending':'passed'})});
  await run();
  await run();
  assert.equal((await run()).fresh.length,0);
  assert.equal(calls,2);
  for(const [name,data] of files){
    if(!name.startsWith('poll-'))continue;
    const {sha256,...body}=data;
    assert.equal(hash(JSON.stringify(body)),sha256);
  }
});
test('publish stays draft and ignores a passing check on the wrong revision',async()=>{
  const pr={state:'open',draft:true,number:7,head:{sha:'new'},base:{sha:'base'}};
  const call=(path,body)=>{
    if(path.startsWith('/git/ref/')){assert.equal(path,'/git/ref/heads/main');return {object:{sha:'base'}};}
    if(path.startsWith('/git/matching'))return [];
    if(path==='/git/commits/base')return {tree:{sha:'parent'}};
    if(path==='/git/trees')return {sha:'tree'};
    if(path==='/git/commits')return {sha:'new'};
    if(path==='/git/refs')return {};
    if(path.startsWith('/compare/'))return {status:'ahead',ahead_by:1,
      files:[{filename:'example/forward.js',additions:1,deletions:0}]};
    if(path.startsWith('/contents/'))return {content:Buffer.from('checked').toString('base64')};
    if(path.startsWith('/pulls?')){assert.equal(path,'/pulls?state=all&base=main&head=YashasviThakur:test');return [];}
    if(path==='/pulls'){assert.equal(body.draft,true);assert.equal(body.base,'main');return pr;}
    if(path==='/pulls/7')return pr;
    assert.ok(path.startsWith('/commits/new/check-runs'));
    return {check_runs:[{name:GATE,app:SONAR_APP,head_sha:'old',status:'completed',conclusion:'success',
      details_url:'https://sonarcloud.io/dashboard?id=YashasviThakur_slow-burn'}]};
  };
  const result=await publish(call,'base','test','checked',{tries:1});
  assert.equal(result.gate.status,'pending');
  assert.equal(result.gate.sha,'new');
});
test('hourly policy waits for complete saturation and stops on contaminated controls',()=>{
  const rows=Array.from({length:9},(_,i)=>({busy:Math.min(i+1,6),direct:'ok',peak:i>=6?1:0,errors:i>=6?1:0}));
  const action=(arm,values,final=false)=>decideHour(arm,values,'mini',final).action;
  assert.equal(action('control',rows),'stop');
  assert.equal(action('before',rows.slice(0,2)),'extend');
  assert.equal(action('before',rows.slice(0,5)),'continue');
  assert.equal(action('before',rows,true),'escalate');
  assert.equal(action('before',rows.slice(0,5),true),'stop');
});
