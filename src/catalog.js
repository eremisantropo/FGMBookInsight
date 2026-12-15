import {marcovaldo, calvinoWorks} from './seed-books.js';

const agent='FGMBookInsight/2.0 (+https://github.com/eremisantropo/FGMBookInsight)';
export const norm = s => String(s??'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const identityTitle=s=>norm(s).replace(/^(?:il|lo|la|i|gli|le|l|un|una|the) /,'');
const tokens = s => norm(s).split(' ').filter(Boolean);
const variants = s => [s, s.split(/[:;–—]|\s+ovvero\s+/i)[0]];
function near(a,b) {
  if(a===b)return 1;
  if(Math.min(a.length,b.length)<4||Math.abs(a.length-b.length)>3)return 0;
  let p=Array.from({length:b.length+1},(_,i)=>i), older;
  for(let i=1;i<=a.length;i++){
    const row=[i];
    for(let j=1;j<=b.length;j++){
      row[j]=Math.min(p[j]+1,row[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));
      if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1]) row[j]=Math.min(row[j],older[j-2]+1);
    }
    older=p;p=row;
  }
  const max=Math.min(3,Math.max(1,Math.floor(Math.max(a.length,b.length)/4)));
  return p[b.length]<=max ? 1-p[b.length]/Math.max(a.length,b.length) : 0;
}
function titleScore(query,title){
  const q=norm(query);
  if(!q)return 1;
  let best=0;
  for(const name of variants(String(title))) {
    const n=norm(name);
    if(n===q||identityTitle(n)===identityTitle(q))return 1;
    if(n.startsWith(q+' ')&&q.length>=5)best=Math.max(best,.93);
    best=Math.max(best,near(q,n)*.92);
  }
  return best;
}
function authorScore(query,author){
  const q=tokens(query), a=tokens(author);
  if(!q.length)return 1;
  if(q.join(' ')===a.join(' '))return 1;
  if(q.length>a.length)return 0;
  const scores=q.map(x=>Math.max(0,...a.map(y=>near(x,y))));
  return scores.some(x=>x<.65)?0: .93*scores.reduce((x,y)=>x+y,0)/q.length;
}
export function rank(item,title,author){
  const t=titleScore(title,item.title), a=authorScore(author,item.author);
  if(t<.67||a<.65)return -1;
  return (title ? .72*t+.28*a : a);
}

export async function fetchJson(url,{fetcher=fetch, timeout=3600}={}){
  try{
    const r=await fetcher(url,{headers:{Accept:'application/json','User-Agent':agent},signal:AbortSignal.timeout(timeout)});
    if(!r.ok)return {value:null,status:r.status};
    return {value:await r.json(),status:r.status};
  }catch{return {value:null,status:null};}
}
const seedSource={title:'Bibliografia di Italo Calvino · Rai Cultura',url:'https://www.raicultura.it/speciali/italocalvino',type:'enciclopedia'};
const seedMarc={key:'seed:marcovaldo',title:marcovaldo.title,author:marcovaldo.author,year:marcovaldo.year,sources:marcovaldo.sources};
const seeds=[seedMarc,...calvinoWorks.filter(x=>!norm(typeof x==='string'?x:x.title).startsWith('marcovaldo')).map((x,i)=>({
  key:'calvino:'+i,title:typeof x==='string'?x:x.title,author:'Italo Calvino',
  year:typeof x==='string'?null:x.year??null,sources:[seedSource]
}))];
const memo=new Map();
const display = x=>({...x,year:Number.isInteger(x.year)&&x.year>=0&&x.year<=2100?x.year:null});
function merge(items,title,author) {
  const groups=[];
  for(const item of items){
    if(!item?.title||!item?.author||/^(various|unknown|anonymous|aa vv|autori vari)$/i.test(norm(item.author)))continue;
    const score=rank(item,title,author);
    if(score<0)continue;
    const existing=groups.find(x=>{
      if(norm(x.author)!==norm(item.author))return false;
      if(x.key.startsWith('seed:')||item.key.startsWith('seed:'))return titleScore(x.title,item.title)>=.93||titleScore(item.title,x.title)>=.93;
      return identityTitle(x.title)===identityTitle(item.title);
    });
    if(existing) {if(item.key.startsWith('wiki:')&&existing.key.startsWith('open:')){existing.title=item.title;existing.year=null;} for(const source of item.sources??[])if(!existing.sources.some(s=>s.url===source.url))existing.sources.push(source);continue;}
    groups.push(display({...item,score,sources:[...(item.sources??[])]}));
  }
  return groups.sort((a,b)=>b.score-a.score).slice(0,30);
}

const wikidataURL=(params)=>'https://www.wikidata.org/w/api.php?'+new URLSearchParams({...params,format:'json'});
const qid=x=>typeof x==='string'&&/^Q[1-9]\d{0,14}$/.test(x);
async function wikidata(title,author,fetcher){
  if(!title)return {items:[],status:'ricerca per titolo'};
  const probe=await fetchJson(wikidataURL({action:'wbsearchentities',search:title,language:'it',limit:'5'}),{fetcher,timeout:2500});
  const ids=(Array.isArray(probe.value?.search)?probe.value.search:[]).map(x=>x.id).filter(qid);
  if(!ids.length)return {items:[],status:probe.status};
  const get=(ids,props)=>fetchJson(wikidataURL({action:'wbgetentities',ids:ids.join('|'),props,languages:'it|en'}),{fetcher,timeout:2500});
  const work=await get(ids,'labels|claims');
  const field=(entity,p)=>Array.isArray(entity?.claims?.[p])?entity.claims[p]:[];
  const authorIds=entity=>field(entity,'P50').map(s=>s.mainsnak?.datavalue?.value?.id).filter(qid).slice(0,3);
  const records=Object.values(work.value?.entities??{}).filter(x=>authorIds(x).length&&qid(x.id));
  const names=[...new Set(records.flatMap(authorIds))];
  if(!names.length)return {items:[],status:work.status};
  const authors=await get(names,'labels');
  const label=e=>e?.labels?.it?.value??e?.labels?.en?.value;
  return {status:authors.status,items:records.flatMap(d=>{
    const t=label(d),a=authorIds(d).map(id=>label(authors.value?.entities?.[id]))
      .find(x=>typeof x==='string'&&(!author||authorScore(author,x)>=.65));
    if(!t||!a)return [];
    return [{key:'wiki:'+d.id,title:t.slice(0,240),author:a.slice(0,200),year:null,
      sources:[{title:'Wikidata · autore dichiarato nell’entità',url:'https://www.wikidata.org/wiki/'+d.id,type:'catalogo'}]}];
  })};
}

export async function catalogSearch({title='',author=''}={},env={},fetcher=fetch) {
  const local=merge(seeds,title,author);
  // A curated identity is returned even if upstream services throttle. Browse authors from both catalogs.
  const key=norm(title)+'|'+norm(author)+'|'+Boolean(env.GOOGLE_BOOKS_KEY);
  if(fetcher===fetch&&memo.get(key)?.until>Date.now())return memo.get(key).value;
  const ol=new URL('https://openlibrary.org/search.json');
  if(title)ol.searchParams.set('title',title);
  if(author)ol.searchParams.set('author',author);
  ol.searchParams.set('limit','28');
  ol.searchParams.set('fields','key,title,author_name,first_publish_year');
  const google=new URL('https://www.googleapis.com/books/v1/volumes');
  google.searchParams.set('q',[title&&'intitle:'+title,author&&'inauthor:'+author].filter(Boolean).join(' '));
  google.searchParams.set('maxResults','20');
  if(env.GOOGLE_BOOKS_KEY)google.searchParams.set('key',env.GOOGLE_BOOKS_KEY);
  const [a,b,c]=await Promise.all([
    fetchJson(ol,{fetcher}),
    env.GOOGLE_BOOKS_KEY ? fetchJson(google,{fetcher}) : Promise.resolve({value:null,status:null}),
    local.some(x=>x.key==='seed:marcovaldo') ? Promise.resolve({items:[],status:'scheda locale'}) : wikidata(title,author,fetcher)
  ]);
  let candidates=[...local,...c.items];
  const includeOpenLibrary=docs=>{for(const d of Array.isArray(docs)?docs:[]){
    if(typeof d.title!=='string'||typeof d.author_name?.[0]!=='string'||!/^\/works\/OL\d+W$/.test(d.key??''))continue;
    for(const name of (d.author_name??[]).slice(0,5)){
      if(typeof name!=='string'||(author&&authorScore(author,name)<.65))continue;
      candidates.push({key:'open:'+d.key.slice(7),title:d.title.slice(0,240),author:name.slice(0,200),
        year:d.first_publish_year,sources:[{title:'Open Library · record dell’opera',url:'https://openlibrary.org'+d.key,type:'catalogo'}]});
      break;
    }
  }};
  includeOpenLibrary(a.value?.docs);
  for(const i of Array.isArray(b.value?.items)?b.value.items:[]){
    const d=i.volumeInfo;
    if(!/^[A-Za-z0-9_-]{1,48}$/.test(i.id??'')||typeof d?.title!=='string'||typeof d.authors?.[0]!=='string')continue;
    const name=author?d.authors.find(x=>typeof x==='string'&&authorScore(author,x)>=.65):d.authors[0];
    if(!name)continue;
    candidates.push({key:'google:'+i.id,title:d.title.slice(0,240),author:name.slice(0,200),year:null,
      sources:[{title:'Google Books · record di edizione',url:'https://books.google.com/books?id='+i.id,type:'catalogo'}]});
  }
  if(a.status===200&&!merge(candidates,title,author).length){
    const q=[];
    const anchors=raw=>tokens(raw).filter(x=>x.length>=4)
      .sort((a,b)=>b.length-a.length).slice(0,2).map(x=>x+'~1').join(' OR ');
    // Retrieve candidates broadly using just one field, then re-check both locally.
    const t=anchors(title), a=anchors(author);
    if(t)q.push('title:('+t+')');
    else if(a)q.push('author:('+a+')');
    if(q.length){
      const fuzzy=new URL(ol);fuzzy.searchParams.delete('title');fuzzy.searchParams.delete('author');
      fuzzy.searchParams.set('q',q.join(' AND '));fuzzy.searchParams.set('limit','14');
      const retry=await fetchJson(fuzzy,{fetcher,timeout:2500});
      includeOpenLibrary(retry.value?.docs);
    }
  }
  const result={items:merge(candidates,title,author),providers:{openLibrary:a.status,wikidata:c.status,googleBooks:env.GOOGLE_BOOKS_KEY?b.status:'non configurato'}};
  if(fetcher===fetch&&(result.items.length||a.status===200)){if(memo.size>=100)memo.delete(memo.keys().next().value);memo.set(key,{value:result,until:Date.now()+180000});}
  return result;
}

export function matchIdentity({items},title,author,key){
  if(key){return items.find(x=>x.key===key)??null;}
  const [first,second]=items;
  if(!first)return null;
  if(first.score>=.91) {
    if(!second||first.score-second.score>=.04) return first;
    // Titles and author equal but distinct bibliographic identities must be selected explicitly.
    if(first.key==='seed:marcovaldo'&&first.score===1&&norm(first.author)===norm(second.author)&&
      titleScore(first.title,second.title)>=.93)return first;
  }
  if(first.key==='seed:marcovaldo'&&first.score>=.74&&(!second||first.score-second.score>=.08))return first;
  return null;
}
