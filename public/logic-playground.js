// Small educational language. Only numeric assignments and PRINT statements are interpreted.
function calculate(source,variables){
 const tokens=source.match(/(?:\d+(?:\.\d+)?|[A-Za-z][A-Za-z0-9_]*|[-+*/()])|\S/g)||[];
 let cursor=0;
 function atom(depth){
   if(depth>16)throw Error('Use fewer nested parentheses.');
   const token=tokens[cursor++];
   if(token==='-')return -atom(depth+1);
   if(token==='('){const value=expression(depth+1);if(tokens[cursor++]!==')')throw Error('Close the parentheses.');return value;}
   if(/^\d+(?:\.\d+)?$/.test(token||''))return Number(token);
   if(variables.has(token))return variables.get(token);
   throw Error('Use a number or a variable already assigned.');
 }
 function product(depth){let value=atom(depth);while(['*','/'].includes(tokens[cursor])){const op=tokens[cursor++],other=atom(depth);value=op==='*'?value*other:value/other;}return value;}
 function expression(depth){let value=product(depth);while(['+','-'].includes(tokens[cursor])){const op=tokens[cursor++],other=product(depth);value=op==='+'?value+other:value-other;}return value;}
 const value=expression(0);if(cursor!==tokens.length||!Number.isFinite(value))throw Error('Check the expression and avoid division by zero.');return value;
}
export function runProgramme(code){
 if(code.length>2000)throw Error('Use at most 2,000 characters.');
 const variables=new Map(),output=[];
 for(const [index,line] of code.split(/\r?\n/).entries()){
   const statement=line.trim();if(!statement)continue;
   try{
     const assign=statement.match(/^LET\s+([A-Za-z][A-Za-z0-9_]*)\s*=\s*(.+)$/i),print=statement.match(/^PRINT\s+(.+)$/i);
     if(assign)variables.set(assign[1],calculate(assign[2],variables));
     else if(print)output.push(String(calculate(print[1],variables)));
     else throw Error('Start the line with LET or PRINT.');
   }catch(err){throw Error('Line '+(index+1)+': '+err.message);}
 }
 return output.join('\n');
}
if(typeof document!=='undefined'){
 const code=document.querySelector('#practice-code'),result=document.querySelector('#practice-result');
 document.querySelector('#run-practice').onclick=()=>{try{result.textContent=runProgramme(code.value)||'Program completed without output.';}catch(error){result.textContent=error.message;}};
 document.querySelector('#reset-practice').onclick=()=>{code.value=code.defaultValue;result.textContent='';};
}
