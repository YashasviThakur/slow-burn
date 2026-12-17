import {Linter} from 'eslint';
import {readFileSync} from 'node:fs';
import {parseGuard,guarded} from './grammar.js';
import {regression} from './fix.js';
import {root} from './store.js';
import {join} from 'node:path';

// A dispatch counts as guarded when a statement before it in the same function is
// `if (CONDITION) return;` and that condition, read in the guard grammar, passes the
// lifecycle regression. So any equivalent guard is recognised, not only one spelling,
// and a guard that does not actually protect the dispatch still leaves it flagged.
function protectedBy(source,fn,node){
  const body=fn.body?.type==='BlockStatement'?fn.body.body:[];
  for(const statement of body){
    if(statement.range[0]>=node.range[0])break;
    if(statement.type!=='IfStatement'||statement.alternate)continue;
    const consequent=statement.consequent.type==='BlockStatement'&&statement.consequent.body.length===1?
      statement.consequent.body[0]:statement.consequent;
    if(consequent.type!=='ReturnStatement'||consequent.argument)continue;
    try{if(regression(guarded(parseGuard('if ('+source.getText(statement.test)+') return;'))))return true;}catch{}
  }
  return false;
}

// One rule for response lifecycle operations. A warning prioritises a trial,
// never substitutes for measuring resources after a completed response.
export const rule={
  meta:{type:'problem',schema:[],messages:{risk:'Review response lifecycle before {{op}}.'}},
  create(context){
    const source=context.sourceCode;
    return {CallExpression(node){
      const call=source.getText(node.callee);
      const parents=source.getAncestors(node);
      const fn=parents.findLast(p=>p.type.includes('Function'));
      if(!fn)return;
      const before=source.text.slice(fn.range[0],node.range[0]);
      let op;
      if(call==='proxy.web' && node.arguments[1]?.name==='res' && !protectedBy(source,fn,node)){
        op='dispatch';
      }
      if(call==='eos' && source.getText(node.arguments[0])==='this.raw' &&
          before.includes('this.sent') && node.parent.type==='ExpressionStatement')op='repeated completion subscription';
      if(call==='res.once' && node.arguments[0]?.value==='close' &&
          node.arguments[1]?.name==='next' && before.includes('handler(req, res, next)'))op='late close subscription';
      if(op)context.report({node,messageId:'risk',data:{op}});
    }};
  }
};
export function scan(source){
  const messages=new Linter().verify(source,[{plugins:{burn:{rules:{lifecycle:rule}}},
    rules:{'burn/lifecycle':'warn'}}]);
  if(messages.some(m=>m.fatal))throw Error('Fixture failed to parse');
  return messages.filter(m=>m.ruleId==='burn/lifecycle');
}
export function scout(){
  const specs=[
    ['fixtures/forward.js',[3]],['src/guard.js',[]],
    ['node_modules/fastify/lib/reply.js',[496]],['node_modules/h3/dist/index.mjs',[2361]]
  ];
  const rows=specs.map(([path,expected])=>{
    const messages=scan(readFileSync(join(root,path),'utf8'));
    return {path,expected,lines:messages.map(m=>m.line),messages};
  });
  const hits=rows.reduce((n,r)=>n+r.lines.filter(line=>r.expected.includes(line)).length,0);
  const flags=rows.reduce((n,r)=>n+r.lines.length,0);
  return {rows,hits,flags,expected:3,precision:flags?hits/flags:null};
}
