import {marcovaldo} from './seed-books.js';
import {norm,fetchJson} from './catalog.js';
const noText='Non ho una fonte testuale verificata per questa sezione. Il record bibliografico da solo non la dimostra.';
const infoSource='https://it.wikipedia.org/wiki/';
function titleMatches(title,page){const t=norm(title),p=norm(page);return p===t||p.startsWith(t+' ');}
async function studySources(work, fetcher) {
  const sources=[];
  const wiki=await fetchJson('https://it.wikipedia.org/w/api.php?'+new URLSearchParams({
    action:'query',generator:'search',gsrsearch:work.title+' '+work.author,gsrlimit:'4',format:'json',
    prop:'extracts|info',exintro:'1',explaintext:'1',inprop:'url',exlimit:'4'
  }),{fetcher});
  let context=null;
  for(const p of Object.values(wiki.value?.query?.pages??{})){
    if(typeof p.title==='string'&&titleMatches(work.title,p.title)&&typeof p.extract==='string'&&
        norm(p.extract).includes(norm(work.author))&&p.fullurl?.startsWith(infoSource)){
      const title=p.title+' · Wikipedia (voce contestuale)';
      sources.push({title,url:p.fullurl,type:'enciclopedia'});
      // Short, explicit quotation, not an asserted plot or a list of chapters.
      const words=p.extract.trim().split(/\s+/);
      if(words.length>=8)context={title,text:words.slice(0,20).join(' ')+(words.length>20?'…':'')};
      break;
    }
  }
  return {sources,context};
}
export function bookId(work,mode){return 'v7|'+mode+'|'+work.key;}
export async function makeBook(work,mode,fetcher=fetch){
  const {title,author,year,key}=work;
  const common={id:bookId(work,mode),mode,title,author,year,workKey:key,sources:work.sources??[]};
  if(key==='seed:marcovaldo'){
    const b={...common,sources:marcovaldo.sources,status:'Scheda di riferimento con fonti indicate; non ancora approvata dalla comunità.',sectionSources:marcovaldo.sectionSources??{}};
    if(mode==='discover'){
      const d=marcovaldo.discovery;
      return {...b,sources:marcovaldo.sources.filter(x=>['catalogo','editore','enciclopedia'].includes(x.type)),
        summary:d.summary,whyRead:d.whyRead,themes:d.themes,limitations:'Anteprima separata: nessun riassunto dei singoli racconti.'};
    }
    const s=marcovaldo.study;
    return {...b,summary:s.summary,extended:s.extended,context:s.context,biography:s.biography,
      characters:s.characters.map(x=>({name:x.name,text:x.description})),
      chapters:s.chapters.map(x=>({name:x.title,text:x.summary})),
      chapterLabel:marcovaldo.chapterLabel||'Racconti, non capitoli',
      concepts:s.conceptMap.map(x=>({name:x.label,children:x.children})),
      quiz:s.quiz.map(x=>({name:x.question,options:x.options,correct:x.answer,text:x.explanation})),
      limitations:s.missing?.join('\n')??''};
  }
  const b={...common,status:'Identità bibliografica riscontrata; contenuto non revisionato.',
    summary:title+' è un’opera attribuita a '+author+'. '+(year?'Il catalogo riporta '+year+'; la data dipende dal record.':'La data non è confermata dai record selezionati.'),
    limitations:noText};
  if(mode==='discover')return b;
  const extra=await studySources(work,fetcher);
  return {...b,sources:[...b.sources,...extra.sources],chapters:[],characters:[],concepts:[],quiz:[],
    context:extra.context?'Breve estratto dalla voce enciclopedica (CC BY-SA): «'+extra.context.text+'»':undefined,
    sectionSources:extra.context?{context:[extra.context.title]}:{},
    limitations:noText+(extra.sources.length?' La voce enciclopedica non basta per dedurre capitoli, personaggi o quiz.':'')};
}
export function publicBook(data) {
  // A discovery request or legacy row must never expose study fields or an editorial addendum.
  if(data.mode!=='discover')return data;
  return Object.fromEntries(Object.entries(data).filter(([k])=>['id','mode','title','author','year','workKey','source','sources','status','summary','whyRead','themes','limitations','sectionSources','saved'].includes(k))
    .map(([k,v])=>[k,k==='sectionSources'?Object.fromEntries(Object.entries(v??{}).filter(([field])=>['summary','whyRead','themes'].includes(field))):v]));
}
