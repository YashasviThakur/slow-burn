// The guard language the Fixer may write in (schema 3).
//
//   GUARD := "if (" EXPR ") return;"
//   EXPR  := TERM { " || " TERM }
//   TERM  := LIT { " && " LIT }
//   LIT   := [ "!" ] FIELD
//
// FIELD is one of the response or request lifecycle properties below, and a guard may use
// at most three literals. A guard is parsed into a small tree and only that tree is ever
// evaluated or written to a file (re-rendered in canonical form), so model text never runs.
//
// The language is deliberately wider than the one correct answer: seven fields, negation,
// conjunction and disjunction give 182 distinct guards with up to two conditions (far more
// with three), most of them wrong. Which one is
// right is decided by the independent lifecycle scenarios in proof/lifecycle.js, which the
// Fixer never sees.
export const FIELDS=Object.freeze({
  'req.complete':(req)=>req.complete,
  'req.destroyed':(req)=>req.destroyed,
  'req.readableAborted':(req)=>req.readableAborted,
  'res.destroyed':(_,res)=>res.destroyed,
  'res.writableEnded':(_,res)=>res.writableEnded,
  'res.closed':(_,res)=>res.closed,
  'res.headersSent':(_,res)=>res.headersSent
});
export const MAX_LITERALS=3;
const NAMES=Object.keys(FIELDS);

export function parseGuard(text){
  if(typeof text!=='string')throw Error('Guard must be a string');
  const source=text.trim().replace(/\s+/g,' ');
  const match=/^if \((.+)\) return;$/.exec(source);
  if(!match)throw Error('Guard must be exactly: if (CONDITION) return;');
  const tokens=match[1].replace(/\(|\)/g,' $& ').split(' ').filter(Boolean);
  if(tokens.some(t=>t==='('||t===')'))throw Error('Parentheses are not part of the guard grammar');
  const terms=[[]];
  let expectLiteral=true;
  for(const token of tokens){
    if(expectLiteral){
      const negated=token.startsWith('!');
      const field=negated?token.slice(1):token;
      if(!NAMES.includes(field))throw Error('Unsupported field: '+field.slice(0,40));
      terms.at(-1).push({field,negated});
      expectLiteral=false;
    }else if(token==='||'){terms.push([]);expectLiteral=true;}
    else if(token==='&&'){expectLiteral=true;}
    else throw Error('Unsupported operator: '+token.slice(0,10));
  }
  if(expectLiteral)throw Error('Guard ends with an operator');
  const literals=terms.flat();
  if(literals.length>MAX_LITERALS)throw Error('At most '+MAX_LITERALS+' conditions');
  const keys=literals.map(l=>(l.negated?'!':'')+l.field);
  if(new Set(keys).size!==keys.length)throw Error('A condition is repeated');
  return {terms,canonical:render(terms),fields:[...new Set(literals.map(l=>l.field))]};
}

export function render(terms){
  return 'if ('+terms.map(term=>term.map(l=>(l.negated?'!':'')+l.field).join(' && ')).join(' || ')+') return;';
}

// A predicate over real (or recorded) req/res objects. True means "skip the dispatch".
export function predicateOf(parsed){
  const {terms}=typeof parsed==='string'?parseGuard(parsed):parsed;
  return (req,res)=>terms.some(term=>term.every(({field,negated})=>Boolean(FIELDS[field](req,res))!==negated));
}

// Wrap a dispatch function with a parsed guard: the same thing inserting the line does.
export function guarded(parsed,dispatch=(proxy,req,res,options)=>proxy.web(req,res,options)){
  const skip=predicateOf(parsed);
  return (proxy,req,res,options)=>skip(req,res)?undefined:dispatch(proxy,req,res,options);
}

// Every guard the grammar admits, smallest first. Used only by the non-model baseline in the
// evaluation suite, to show what blind search over the language achieves without a model.
export function enumerate(maxLiterals=2){
  const lits=NAMES.flatMap(field=>[{field,negated:false},{field,negated:true}]);
  const seen=new Set(),out=[];
  const add=terms=>{
    const canonical=render(terms);
    try{parseGuard(canonical);}catch{return;}
    const key=terms.map(t=>t.map(l=>(l.negated?'!':'')+l.field).sort((a,b)=>a.localeCompare(b)).join('&')).sort((a,b)=>a.localeCompare(b)).join('|');
    if(seen.has(key))return;
    seen.add(key);out.push(canonical);
  };
  for(const a of lits)add([[a]]);
  if(maxLiterals>=2)for(const a of lits)for(const b of lits){
    if(a.field===b.field)continue;
    add([[a],[b]]);add([[a,b]]);
  }
  if(maxLiterals>=3)for(const a of lits)for(const b of lits)for(const c of lits){
    if(new Set([a.field,b.field,c.field]).size<3)continue;
    add([[a],[b],[c]]);add([[a,b],[c]]);add([[a,b,c]]);
  }
  return out;
}
