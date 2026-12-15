export default {async fetch(req,env){
 const u=new URL(req.url);
 const json=(data,status=200)=>Response.json(data,{status});
 if(!u.pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
 try{
 if(!env.DB)return json({error:'Database D1 non configurato'},503);
 await env.DB.batch([env.DB.prepare("CREATE TABLE IF NOT EXISTS books (id TEXT PRIMARY KEY,title TEXT NOT NULL,author TEXT NOT NULL,data TEXT NOT NULL,created TEXT DEFAULT CURRENT_TIMESTAMP)"),env.DB.prepare("CREATE TABLE IF NOT EXISTS contributions (id INTEGER PRIMARY KEY AUTOINCREMENT,book_id TEXT NOT NULL REFERENCES books(id),proposal TEXT NOT NULL,status TEXT DEFAULT 'pending',created TEXT DEFAULT CURRENT_TIMESTAMP)")]);
 if(u.pathname==='/api/library'&&req.method==='GET'){
 const {results}=await env.DB.prepare('SELECT id,title,author FROM books ORDER BY created DESC LIMIT 100').all();return json(results);}
 if(u.pathname==='/api/book'&&req.method==='GET'){
 const row=await env.DB.prepare('SELECT * FROM books WHERE id=?').bind(u.searchParams.get('id')).first();return row?json(JSON.parse(row.data)):json({error:'Opera non trovata'},404);}
 if(u.pathname==='/api/analyze'&&req.method==='POST'){
 const {title,author}=await req.json();
 if(typeof title!=='string'||typeof author!=='string'||!title.trim()||!author.trim()||title.length>200||author.length>200)return json({error:'Titolo e autore obbligatori'},400);
 const id=(title.trim()+'|'+author.trim()).normalize('NFKC').toLowerCase();
 const old=await env.DB.prepare('SELECT data FROM books WHERE id=?').bind(id).first();if(old)return json(JSON.parse(old.data));
 if(!env.ADMIN_TOKEN||req.headers.get('Authorization')!=='Bearer '+env.ADMIN_TOKEN)return json({error:'Nuova opera: generazione riservata al curatore durante il collaudo.'},403);
 if(!env.OPENAI_API_KEY||!env.OPENAI_MODEL)return json({error:'Motore AI non configurato'},503);
 const response=await fetch('https://api.openai.com/v1/chat/completions',{method:'POST',headers:{Authorization:'Bearer '+env.OPENAI_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({model:env.OPENAI_MODEL,response_format:{type:'json_object'},messages:[{role:'system',content:'Sei un curatore letterario. Scrivi in italiano, con parole originali, senza citazioni estese o ricostruzioni sostitutive. Non inventare capitoli o fonti. Dichiara limiti e incertezze. Restituisci JSON con summary, extended, biography, context, limitations (stringhe), chapters e characters (array di oggetti name,text), concepts (array di oggetti name,children, dove children è array di stringhe), quiz (array di 10 oggetti: name domanda, text soluzione motivata; per 4 domande oggettive aggiungi options array di 2-4 stringhe e correct indice intero da zero; per 6 domande aperte e interpretative ometti options e correct). Se opera ignota dichiaralo.'},{role:'user',content:JSON.stringify({title,author})}]})});
 if(!response.ok)return json({error:'Errore del motore AI'},502);
 const raw=await response.json();const data=JSON.parse(raw.choices[0].message.content);if(typeof data.summary!=='string')return json({error:'Risposta AI non valida'},502);
 const book={...data,title:title.trim(),author:author.trim(),status:'Generata da AI, non verificata'};
 await env.DB.prepare('INSERT OR IGNORE INTO books(id,title,author,data) VALUES(?,?,?,?)').bind(id,book.title,book.author,JSON.stringify(book)).run();return json(book);}
 if(u.pathname==='/api/contribute'&&req.method==='POST'){
 const {id,proposal}=await req.json();if(typeof id!=='string'||typeof proposal!=='string'||proposal.length>3000||!proposal.trim())return json({error:'Contributo non valido'},400);
 if(!env.ADMIN_TOKEN||req.headers.get('Authorization')!=='Bearer '+env.ADMIN_TOKEN)return json({error:'Contributi in collaudo: accesso riservato'},403);
 await env.DB.prepare('INSERT INTO contributions(book_id,proposal) VALUES(?,?)').bind(id,proposal).run();return json({ok:true});}
 return json({error:'Percorso non trovato'},404);
 }catch(e){return json({error:'Operazione non riuscita'},500);}
}};