import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {catalogSearch,matchIdentity} from '../src/catalog.js';
import {makeBook,publicBook} from '../src/books.js';
import worker from '../src/worker.js';

const admin='laboratory-administrator-not-a-real-secret';
const unavailable=async()=>new Response('busy',{status:503});
function fixture(){
 const sqlite=new DatabaseSync(':memory:');
 sqlite.exec('PRAGMA foreign_keys=ON');
 for(const name of ['0001_library.sql','0002_collaboration.sql'])
   sqlite.exec(readFileSync(new URL('../migrations/'+name,import.meta.url),'utf8'));
 const DB={prepare(sql){const stmt=sqlite.prepare(sql),bind=(...v)=>({
   first:async()=>stmt.get(...v)||null,all:async()=>({results:stmt.all(...v)}),
   run:async()=>{const r=stmt.run(...v);return {meta:{changes:Number(r.changes),last_row_id:Number(r.lastInsertRowid)}};}
 });return {...bind(),bind};}};
 return {sqlite,DB,call:(path,{token,data,secret=admin,db=DB}={})=>worker.fetch(new Request('https://localhost/api/'+path,{
   method:data?'POST':'GET',headers:{...(data?{'content-type':'application/json'}:{}),...(token?{authorization:'Bearer '+token}:{})},
   body:data?JSON.stringify(data):undefined}),{DB:db,ADMIN_TOKEN:secret})};
}

test('typos, title-only, author-only and wrong attribution',async()=>{
 for(const [title,author] of [['Marcovaldo',''],['marcovlado','calivno'],['Marcovaldo','Italo Calvino']]){
   const r=await catalogSearch({title,author},{},unavailable);
   assert.equal(matchIdentity(r,title,author)?.key,'seed:marcovaldo');
 }
 const only=await catalogSearch({author:'calvino'},{},unavailable);
 assert.ok(only.items.length>=8);
 assert.ok(only.items.every(x=>x.author==='Italo Calvino'));
 assert.equal((await catalogSearch({title:'Marcovaldo',author:'Dante Alighieri'},{},unavailable)).items.length,0);
});

test('same title from unrelated authors is not chosen automatically',async()=>{
 const fetcher=async()=>Response.json({docs:[
   {key:'/works/OL100W',title:'Un titolo comune',author_name:['Autore Primo']},
   {key:'/works/OL200W',title:'Un titolo comune',author_name:['Autore Secondo']}
 ]});
 const r=await catalogSearch({title:'Un titolo comune'},{},fetcher);
 assert.equal(matchIdentity(r,'Un titolo comune',''),null);
 assert.equal(matchIdentity(r,'Un titolo comune','','open:OL200W')?.author,'Autore Secondo');
});

test('study and discovery use different payloads; a missing index is not invented',async()=>{
 const r=await catalogSearch({title:'Marcovaldo'},{},unavailable);
 const w=matchIdentity(r,'Marcovaldo','');
 const d=publicBook(await makeBook(w,'discover',unavailable));
 const s=publicBook(await makeBook(w,'study',unavailable));
 assert.notEqual(d.id,s.id);
 for(const field of ['chapters','quiz','context','characters','biography'])assert.equal(d[field],undefined);
 assert.ok(!JSON.stringify(d).includes('pericoloso'));
 assert.match(s.chapterLabel,/4 commentati su 20/);
 assert.equal(s.chapters.length,4);
 assert.equal(s.quiz.length,4);
 assert.ok(s.quiz.every(q=>q.options[q.correct]));
 const other=await makeBook({key:'open:OL999W',title:'Opera senza prove',author:'Nome',sources:[]},'study',unavailable);
 assert.deepEqual(other.chapters,[]);
 assert.match(other.limitations,/Non ho una fonte/);
});

test('public reading and safe author filter do not need admin or AI',async()=>{
 const {call}=fixture();
 const original=globalThis.fetch;globalThis.fetch=unavailable;
 try{
   assert.equal((await call('analyze',{data:{title:'Marcovaldo',mode:'discover'}})).status,200);
   const byAuthor=await call('analyze',{data:{author:'Calvino',mode:'study'},db:null});
   assert.ok((await byAuthor.json()).candidates.length>=8);
   assert.equal((await call('save',{data:{title:'Marcovaldo',author:'Italo Calvino',mode:'study',key:'seed:marcovaldo'}})).status,200);
   const list=await (await call('library')).json();assert.equal(list.length,1);assert.equal(list[0].mode,'study');
   const book=await (await call('book?id='+encodeURIComponent(list[0].id))).json();
   assert.equal(book.saved,true);assert.equal(book.chapters.length,4);
   assert.equal((await call('save',{data:{title:'Altro',author:'Autore',mode:'study',key:'fake'}})).status,403);
 }finally{globalThis.fetch=original;}
});

test('scoped collaborator, immutable third-party moderation decision, no public pending notes',async()=>{
 const {sqlite,call}=fixture();
 sqlite.exec("INSERT INTO books(id,title,author,data) VALUES('one','Marcovaldo','Italo Calvino','{}')");
 assert.equal((await call('admin/collaborators',{data:{name:'Student'}})).status,401);
 assert.equal((await call('admin/collaborators',{token:admin,data:{name:'Student'},secret:''})).status,503);
 const create=await call('admin/collaborators',{token:admin,data:{name:'Student'}});
 assert.equal(create.status,201);
 const {id,token}=await create.json();assert.match(token,/^bi_[a-f0-9]{64}$/);
 assert.notEqual(sqlite.prepare('SELECT token_hash FROM fgm_collaborators').get().token_hash,token);
 assert.equal((await call('admin/proposals',{token})).status,403);
 const data={bookId:'one',text:'Correzione sostenuta da una fonte',source:'https://example.test/edizione'};
 assert.equal((await call('proposals',{token,data:{...data,source:'javascript:alert(1)'}})).status,400);
 const proposal=await call('proposals',{token,data});assert.equal(proposal.status,201);
 const submitted=(await proposal.json()).id;
 assert.deepEqual(await (await call('revisions?bookId=one')).json(),[]);
 assert.equal((await call('admin/review',{token:admin,data:{id:submitted,decision:'approved'}})).status,200);
 const entries=await (await call('revisions?bookId=one')).json();
 assert.equal(entries.length,1);assert.equal(entries[0].text,data.text);assert.equal(entries[0].collaborator,undefined);
 assert.equal((await call('admin/review',{token:admin,data:{id:submitted,decision:'rejected'}})).status,409);
 assert.equal((await call('admin/revoke',{token:admin,data:{id}})).status,200);
 assert.equal((await call('proposals',{token,data})).status,403);
});

test('fallback fuzzy query for a non-curated book validates candidate again',async()=>{
 const seen=[];
 const mock=async input=>{
   const url=new URL(input);seen.push(url);
   if(url.hostname!=='openlibrary.org')return new Response('busy',{status:503});
   if(!url.searchParams.has('q'))return Response.json({docs:[]});
   return Response.json({docs:[{key:'/works/OL600W',title:'Moby Dick',author_name:['Herman Melville']},
     {key:'/works/OL601W',title:'Moby Dick',author_name:['An Unknown Author']}]});
 };
 const r=await catalogSearch({title:'Moby Dck',author:'Herman Melvile'},{},mock);
 assert.ok(seen.some(u=>u.searchParams.get('q')?.includes('moby~1')));
 assert.deepEqual(r.items.map(x=>x.author),['Herman Melville']);
});

test('non-curated study can quote brief corroborated context but not fabricate contents',async()=>{
 const work={key:'open:OL777W',title:'Titolo verificato',author:'Autore Corretto',sources:[]};
 const authoritative=async()=>Response.json({query:{pages:{
   1:{title:'Titolo verificato',extract:'Titolo verificato è una raccolta pubblicata da Autore Corretto in più edizioni. Questa voce presenta i dati bibliografici e non riproduce il testo integrale della raccolta.',fullurl:'https://it.wikipedia.org/wiki/Titolo_verificato'},
   2:{title:'Titolo verificato',extract:'Titolo verificato è un’opera molto diversa attribuita a Sbagliato Autore.',fullurl:'https://it.wikipedia.org/wiki/Omonimia'}
 }}});
 const s=await makeBook(work,'study',authoritative);
 assert.match(s.context,/CC BY-SA/);
 assert.equal(s.context.split('«')[1].split('»')[0].split(/\s+/).length,20);
 assert.ok(s.sources[0].url.endsWith('Titolo_verificato'));
 assert.deepEqual(s.chapters,[]);
 assert.equal((await makeBook(work,'discover',authoritative)).context,undefined);
});
