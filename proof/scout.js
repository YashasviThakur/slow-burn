import {Linter} from 'eslint';
import {readFileSync} from 'node:fs';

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
      if(call==='proxy.web' && node.arguments[1]?.name==='res' &&
        !/if\s*\(res\.destroyed(?:\s*\|\|\s*res\.writableEnded)?\)\s*return;/.test(before)){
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
    const messages=scan(readFileSync(path,'utf8'));
    return {path,expected,lines:messages.map(m=>m.line),messages};
  });
  const hits=rows.reduce((n,r)=>n+r.lines.filter(line=>r.expected.includes(line)).length,0);
  const flags=rows.reduce((n,r)=>n+r.lines.length,0);
  return {rows,hits,flags,expected:3,precision:flags?hits/flags:null};
}
