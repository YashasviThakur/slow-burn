// The h3 repair as a draft pull request on this project: one added line in the example, judged by
// the same gate as the httpxy draft. Never merged, never sent upstream.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {api,handOff} from './draft.js';
import {root,git} from './store.js';
import {render} from './h3.js';

const file='example/h3-middleware.js';
const save=(db,receipt)=>{db.save('pull.json',receipt);return receipt;};
export async function draftH3(db,source,{call=api,read=()=>readFileSync(join(root,file),'utf8'),
  revision=git('rev-parse','HEAD'),clean=!git('status','--porcelain'),...options}={}){
  const text=read().replaceAll('\r\n','\n'),line='  '+render(source);
  if(text.includes(line.trim()))return save(db,{url:null,number:null,state:'already guarded',head:null});
  const next=text.replace(/^export function middleware\(req, res, next\) \{\n/m,'$&'+line+'\n');
  if(next===text)throw Error('The example middleware no longer matches');
  if(!clean)throw Error('Only a clean checkout can create a draft');
  const head='repair-h3-'+revision.slice(0,8)+'-'+db.id;
  let pr=call('/pulls?state=all&head=YashasviThakur:'+head+'&base=main')[0];
  if(!pr){
    if(call('/git/ref/heads/main').object.sha!==revision)throw Error('Remote base has moved');
    const parent=call('/git/commits/'+revision);
    const tree=call('/git/trees',{base_tree:parent.tree.sha,tree:[{path:file,mode:'100644',type:'blob',content:next}]});
    const commit=call('/git/commits',{message:'Release a request whose client has gone',tree:tree.sha,parents:[revision]});
    call('/git/refs',{ref:'refs/heads/'+head,sha:commit.sha});
    pr=call('/pulls',{base:'main',head,draft:true,title:'Release h3 requests whose client has gone',
      body:'Verified candidate from run '+db.id+' for the h3 example only. One added line. No upstream changes.'});
  }
  return handOff(db,call,pr,head,{render:()=>{},...options});
}
