// Small expression grammar shared by the graph and calculator. No script execution.
const fns = {sin:Math.sin,cos:Math.cos,tan:Math.tan,sqrt:Math.sqrt,log:Math.log10,ln:Math.log,abs:Math.abs,exp:Math.exp};
export function expression(source, variable=false) {
 if(typeof source!=='string'||source.length>120)throw Error('Use at most 120 characters.');
 const tokens=source.toLowerCase().match(/\d+(?:\.\d*)?|\.\d+|[a-z]+|\S/g)||[];
 let i=0;
 const take=s=>tokens[i]===s&&++i;
 function atom(){
  if(take('('))return group();
  const a=tokens[i++];
  if(a==='x'&&variable)return x=>x;
  if(a==='pi'||a==='e')return ()=>a==='pi'?Math.PI:Math.E;
  if(Object.hasOwn(fns,a)&&take('(')){const g=group();return x=>fns[a](g(x))}
  if(!/^[.\d]/.test(a)||!Number.isFinite(Number(a)))throw Error('Check the expression. Use * for multiplication.');
  return ()=>Number(a);
 }
 function group(){const a=sum();if(!take(')'))throw Error('Missing closing parenthesis.');return a}
 function unary(){
  if(take('-')){const a=unary();return x=>-a(x)}
  if(take('+'))return unary();
  const a=atom();
  if(take('^')){const b=unary();return x=>a(x)**b(x)}
  return a;
 }
 function combine(next,operators){
  let a=next();
  while(operators.includes(tokens[i])){
   const op=tokens[i++],left=a,right=next();
   a=x=>op==='*'?left(x)*right(x):op==='/'?left(x)/right(x):op==='+'?left(x)+right(x):left(x)-right(x);
  }
  return a;
 }
 const product=()=>combine(unary,['*','/']),sum=()=>combine(product,['+','-']);
 const compute=sum();
 if(i!==tokens.length)throw Error('Unexpected symbol. Use * for multiplication.');
 return compute;
}
export function resistance(values,series){
 return series?values.reduce((a,b)=>a+b):1/values.reduce((a,b)=>a+1/b,0);
}
