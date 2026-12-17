import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {binary} from '../src/binaries.js';
import {patch} from './fix.js';
import {git,hash} from './store.js';
import {render} from './report.js';

const repo='YashasviThakur/slow-burn';
function api(path,body){
  const response=execFileSync(binary('gh'),['api','repos/'+repo+path,...(body?['--method','POST','--input','-']:[])],
    {input:body?JSON.stringify(body):undefined,encoding:'utf8',timeout:30000});
  return JSON.parse(response);
}
export function draft(db,call=api){
  const meta=db.read('meta.json'),approval=db.read('approval.json');
  if(!meta.live||meta.dirty||approval.status!=='human review'||!approval.candidate||
    db.read('fixer.json').mode!=='Tirion'||meta.revision!==git('rev-parse','HEAD')||git('status','--porcelain')){
    throw Error('Only an unchanged, clean, live and verified run can create a draft');
  }
  const {change,next}=patch(approval.source);
  const file='example/forward.js';
  const current=hash(readFileSync(file,'utf8').replaceAll('\r\n','\n'));
  if(current===change.candidate){
    // The same guard was already reviewed and merged. Nothing new to propose.
    const receipt={url:null,number:null,state:'already applied',head:null};
    db.save('pull.json',receipt);
    render(db);
    return receipt;
  }
  if(current!==change.original ||
    change.candidate!==approval.candidate || hash(readFileSync(db.file('candidate.js')))!==change.candidate)
    throw Error('Candidate mismatch');
  if(!call('').private)throw Error('Only the private Slow Burn project is allowed');
  const head='repair-'+approval.candidate.slice(0,16);
  const base='main';
  const existing=call('/pulls?state=all&head=YashasviThakur:'+head+'&base='+base);
  let pr=existing[0];
  if(!pr){
    if(call('/git/ref/heads/'+base).object.sha!==meta.revision)throw Error('Remote base has moved');
    const refs=call('/git/matching-refs/heads/'+head);
    const ref='refs/heads/'+head;
    if(!refs.some(item=>item.ref===ref)){
      const parent=call('/git/commits/'+meta.revision);
      const tree=call('/git/trees',{base_tree:parent.tree.sha,
        tree:[{path:file,mode:'100644',type:'blob',content:next}]});
      const commit=call('/git/commits',{message:'Skip dispatch for a closed proxy response',
        tree:tree.sha,parents:[meta.revision]});
      call('/git/refs',{ref,sha:commit.sha});
    }
    const diff=call('/compare/'+meta.revision+'...'+head);
    const data=call('/contents/'+file+'?ref='+head);
    if(diff.files?.length!==1||diff.files[0].filename!==file||diff.files[0].additions!==1||
      diff.files[0].deletions!==0||hash(Buffer.from(data.content,'base64'))!==change.candidate)
      throw Error('Remote diff failed review');
    pr=call('/pulls',{base,head,draft:true,title:'Guard the example proxy against closed responses',
      body:'Tirion candidate for the local example only. One added line. Same regression failed before and passed after. '+
      'Run '+meta.id+' ('+meta.profile+'). See the control, queue and latency evidence before merging. No upstream changes.'});
  }
  const receipt={url:pr.html_url,number:pr.number,state:pr.state,head};
  db.save('pull.json',receipt);
  render(db);
  return receipt;
}
