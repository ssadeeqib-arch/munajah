// Arabic normalisation and fuzzy matching, shared by search and recitation
const DIA=/[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640\u200c-\u200f]/g;
function norm(s){return (s||'').replace(DIA,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/ؤ/g,'و').replace(/ئ/g,'ي').replace(/[^\u0621-\u064a ]+/g,' ').replace(/\s+/g,' ').trim()}
function tri(s){const t=' '+s+' ',o=new Set();for(let i=0;i<t.length-2;i++)o.add(t.slice(i,i+3));return o}
function makeIndex(list){const ix=list.map(d=>({d,g:tri(norm(d.ar))}));const df=new Map();ix.forEach(x=>x.g.forEach(k=>df.set(k,(df.get(k)||0)+1)));
 return {ix,w:k=>Math.log(1+ix.length/(1+(df.get(k)||0)))}}
// share of what was said that is found in each du'a; rare letter groups count more
function match(I,said,n=5){const q=tri(norm(said));if(norm(said).length<5)return[];let tot=0;q.forEach(k=>tot+=I.w(k));
 return I.ix.map(x=>{let h=0;q.forEach(k=>{if(x.g.has(k))h+=I.w(k)});const c=h/tot;return{d:x.d,c,s:c+.12*Math.min(1,q.size/x.g.size)}}).filter(r=>r.c>.5).sort((a,b)=>b.s-a.s).slice(0,n)}
if(typeof module!='undefined')module.exports={norm,makeIndex,match};
