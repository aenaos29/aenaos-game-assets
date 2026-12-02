// Standalone pure helpers; adapter to existing engine required.
export type Side = 'EMMA' | 'AENAOS';
export type Difficulty = 'EASY' | 'MEDIUM' | 'HARD';
export type RNG = () => number; // seeded [0,1), checkpointed by caller
const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x));
export function questionInfluence(weight:number, side:Side, difficulty:Difficulty, answered:boolean):number {
  return !answered ? 0 : weight*(side==='AENAOS' && weight<0 ? 1+({EASY:0,MEDIUM:.04,HARD:.08}[difficulty]) : 1);
}
export function verdict(probabilities:readonly number[], progressiveSigned:number, selectionRng:RNG, voteRng:RNG, delta=.10){
  if(probabilities.length!==9) throw Error('Nine jurors required');
  const ids=Array.from({length:9},(_,i)=>i), selected:number[]=[];
  if(progressiveSigned!==0) for(let i=0;i<2;i++) selected.push(ids.splice(Math.floor(selectionRng()*ids.length),1)[0]);
  const p=probabilities.map((v,i)=>selected.includes(i)?clamp(v+Math.sign(progressiveSigned)*delta,.01,.99):v);
  const votes=p.map(v=>voteRng()<v?'EMMA':'AENAOS'); const emma=votes.filter(v=>v==='EMMA').length;
  return {selected,p,votes,emma,aenaos:9-emma,winner:emma>=5?'EMMA':'AENAOS'};
}
// Signed deviation normalized by absolute credited influence, not hidden vote prediction.
export function settlementProposal(signed:number,absolute:number,npc:Side,completed:number,offered:boolean,threshold=.1){
  if(completed<3||offered) return null;
  const deviation=absolute>0?clamp(signed/absolute,-1,1):0;
  if(deviation*(npc==='EMMA'?1:-1)>threshold) return null;
  return {amount:Math.round(1000000+500000*deviation),deviation};
}
export function courtDay(completed:number,total:number,closing=false){
  if(closing)return 4; if(completed<=1)return 1;
  return completed<=1+Math.floor((total-1)/2)?2:3;
}
export function financialSummary(outcome:'EMMA'|'AENAOS'|'SETTLEMENT',days:number,amount:number){
  if(!Number.isInteger(days)||days<1||days>4)throw Error('Invalid court days');
  if(outcome==='EMMA'&&(amount<800000||amount>3000000||days!==4))throw Error('Invalid award');
  if(outcome==='SETTLEMENT'&&(amount<500000||amount>1500000||days<2))throw Error('Invalid settlement');
  if(outcome==='AENAOS'&&(amount!==0||days!==4))throw Error('Invalid defense verdict');
  if(!Number.isSafeInteger(amount))throw Error('Integer TOK required');
  const tax=Math.round(amount*.2),lex=outcome==='AENAOS'?days*5000:Math.round((amount-tax)*.25),costs=days*5000;
  return {days,gross:amount,tax,lex,arthur:0,costs,expensesPaidBy:outcome==='AENAOS'?'EMMA':'AENAOS',emmaNet:amount-tax-lex-(outcome==='AENAOS'?costs:0),aenaosNet:-amount-(outcome==='AENAOS'?0:costs),restoration:outcome==='AENAOS'?null:'16-bit'};
}
export const randomAward=(rng:RNG)=>800000+Math.floor(rng()*2200001);
