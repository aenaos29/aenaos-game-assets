import type {Side,RNG} from './completionCore';
type Tone='gentle'|'neutral'|'aggressive';
interface Fact {inferenceId:string;questionIds:string[];sourceLabel:string;legacyPolarity:number}
interface Witness {witnessId:string;name:string;preferred:Record<Side,string>;preferredText:Record<Side,string>;facts:Fact[]}
interface Content {witnesses:Witness[];introductions:Record<Side,Record<Tone,string[]>>;conclusions:Record<Side,Record<Tone,string[]>>;fallback:string}
interface RecordEntry {witnessId:string;questionId:string;inferenceId:string;creditedInfluence:number;answered:boolean}
export function composeClosing(content:Content,side:Side,tone:Tone,record:readonly RecordEntry[],rng:RNG){
 const sign=side==='EMMA'?1:-1; const pick=(a:string[])=>a[Math.floor(rng()*a.length)];
 const valid=record.filter(r=>r.answered); const ranked=content.witnesses.map(w=>({w,score:valid.filter(r=>r.witnessId===w.witnessId).reduce((s,r)=>s+r.creditedInfluence*sign,0)})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score||a.w.witnessId.localeCompare(b.w.witnessId));
 const sentences:string[]=[],citedInferenceIds:string[]=[];
 for(const {w} of ranked){
  const candidates=w.facts.filter(f=>valid.some(r=>r.witnessId===w.witnessId&&r.inferenceId===f.inferenceId&&f.questionIds.includes(r.questionId)&&r.creditedInfluence*sign>0));
  const f=candidates.find(f=>f.inferenceId===w.preferred[side])??candidates[0]; if(!f)continue;
  // Use source label verbatim for fallback; first-person labels are quoted, not reinterpreted.
  sentences.push(f.inferenceId===w.preferred[side]?w.preferredText[side]:`${w.name} testified: “${f.sourceLabel.replace(/[.]$/,'')}.”`); citedInferenceIds.push(f.inferenceId); if(sentences.length===5)break;
 }
 return {text:[pick(content.introductions[side][tone]),...(sentences.length?sentences:[content.fallback]),pick(content.conclusions[side][tone])].join(' '),citedInferenceIds};
}
