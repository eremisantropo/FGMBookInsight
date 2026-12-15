import {catalogSearch, matchIdentity, norm} from './catalog.js';
import {bookId,makeBook,publicBook} from './books.js';
import {routeCollaboration} from './collaboration.js';
import {adminAccess,fits,readJson} from './http.js';

const json=(data,status=200)=>Response.json(data,{status,headers:{
  'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'
}});
const modeOk=mode=>['discover','study'].includes(mode);
function criteria(title,author){return typeof title==='string'&&typeof author==='string'&&
  title.length<=200&&author.length<=200&&Boolean(norm(title)||norm(author));}
const listLimit=100;

export default {async fetch(req,env){
  const u=new URL(req.url), path=u.pathname;
  if(!path.startsWith('/api/'))return env.ASSETS.fetch(req);
  try{
    if(path==='/api/ai-status'&&req.method==='GET'){
      const model='@cf/meta/llama-3.3-70b-instruct-fp8-fast';
      if(!env.AI)return json({ok:false,stage:'binding',model},503);
      try{
        const result=await env.AI.run(model,{messages:[{role:'user',content:'Rispondi soltanto con la parola OK.'}],max_tokens:12});
        const response=typeof result?.response==='string'?result.response.trim():'';
        return json({ok:Boolean(response),stage:'inference',model,response:response.slice(0,100)},response?200:502);
      }catch(e){console.error('AI diagnostic',e?.name,e?.message);return json({ok:false,stage:'inference',model,error:String(e?.message??'Unknown error').replace(/(?:Bearer\s+|token[=:]\s*)[^\s,;]+/gi,'[redacted]').slice(0,350)},502);}
    }
    const collab=await routeCollaboration(req,env,json);
    if(collab)return collab;
    if(path==='/api/search'&&req.method==='GET'){
      const title=u.searchParams.get('title')?.trim()??'',author=u.searchParams.get('author')?.trim()??'';
      if(!criteria(title,author))return json({error:'Inserisci un titolo o un autore valido'},400);
      return json(await catalogSearch({title,author},env));
    }
    if(path==='/api/analyze'&&req.method==='POST'){
      const d=await readJson(req);
      const {title='',author='',mode='discover',key=null}=d??{};
      if(!d||!criteria(title,author)||!modeOk(mode)||key!==null&&!fits(key,1,80))return json({error:'Titolo, autore o modalità non validi'},400);
      const found=await catalogSearch({title,author},env);
      if(!norm(title))return json({candidates:found.items,providers:found.providers,choose:true});
      const work=matchIdentity(found,title,author,key);
      if(!work)return found.items.length
        ?json({candidates:found.items,providers:found.providers,choose:true})
        :json({error:found.providers.openLibrary===200?'Nessuna opera identificata con questi termini.':'Catalogo esterno non disponibile e nessuna corrispondenza nel catalogo locale.'},found.providers.openLibrary===200?404:503);
      const id=bookId(work,mode);
      const old=env.DB?await env.DB.prepare('SELECT data FROM books WHERE id=?').bind(id).first():null;
      if(old)return json(publicBook({...JSON.parse(old.data),mode,saved:true}));
      const book=await makeBook(work,mode,fetch,env.AI);
      return json(publicBook({...book,saved:false}));
    }
    if(!env.DB)return json({error:'Database D1 non configurato'},503);
    if(path==='/api/save'&&req.method==='POST'){
      const d=await readJson(req);
      const {title='',author='',mode='discover',key=''}=d??{};
      if(!d||!criteria(title,author)||!norm(title)||!modeOk(mode)||!fits(key,1,80))return json({error:'Scheda non valida'},400);
      if(key!=='seed:marcovaldo'&&!await adminAccess(req,env))return json({error:'Il curatore deve prima approvare questa scheda per la biblioteca pubblica.'},403);
      const found=await catalogSearch({title,author},env);
      const work=matchIdentity(found,title,author,key);
      if(!work)return json({error:'Opera non confermata'},404);
      const book=publicBook(await makeBook(work,mode,fetch,env.AI));
      await env.DB.prepare('INSERT OR IGNORE INTO books(id,title,author,data) VALUES(?,?,?,?)')
        .bind(book.id,book.title,book.author,JSON.stringify(book)).run();
      return json({ok:true,id:book.id});
    }
    if(path==='/api/library'&&req.method==='GET'){
      const {results}=await env.DB.prepare("SELECT id,title,author FROM books WHERE id LIKE 'v7|%' OR id LIKE 'v6|%' ORDER BY created DESC LIMIT ?").bind(listLimit).all();
      return json(results.map(b=>({...b,mode:b.id.split('|')[1]==='discover'?'discover':'study'})));
    }
    if(path==='/api/book'&&req.method==='GET'){
      const id=u.searchParams.get('id'); if(!fits(id,1,240))return json({error:'Identificativo non valido'},400);
      const row=await env.DB.prepare('SELECT data FROM books WHERE id=?').bind(id).first();
      return row?json(publicBook({...JSON.parse(row.data),mode:id.split('|')[1]==='discover'?'discover':'study',saved:true})):json({error:'Opera non trovata'},404);
    }
    return json({error:'Percorso non trovato'},404);
  }catch(error){
    console.error('BookInsight failure',path,error?.name);
    return json({error:'Operazione non riuscita. In anteprima verifica che le migrazioni locali siano applicate.'},500);
  }
}};
