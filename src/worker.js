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
 const {title,author,mode='discover'}=await req.json();
 if(!['discover','study'].includes(mode))return json({error:'Modalità non valida'},400);
 if(typeof title!=='string'||typeof author!=='string'||!title.trim()||!author.trim()||title.length>200||author.length>200)return json({error:'Titolo e autore obbligatori'},400);
 const id='v2|'+mode+'|'+(title.trim()+'|'+author.trim()).normalize('NFKC').toLowerCase();
 const old=await env.DB.prepare('SELECT data FROM books WHERE id=?').bind(id).first();if(old)return json(JSON.parse(old.data));
 if(!env.ADMIN_TOKEN||req.headers.get('Authorization')!=='Bearer '+env.ADMIN_TOKEN)return json({error:'Nuova opera: generazione riservata al curatore durante il collaudo.'},403);
 const lookup=await fetch('https://openlibrary.org/search.json?'+new URLSearchParams({title,author,limit:'5',fields:'key,title,author_name,first_publish_year,isbn'}));
 if(!lookup.ok)return json({error:'Catalogo bibliografico temporaneamente non disponibile. Riprova.'},503);
 const catalog=await lookup.json();
 const norm=s=>s.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().trim();
 const match=(catalog.docs||[]).find(d=>norm(d.title||'')===norm(title)&&(d.author_name||[]).some(a=>norm(a)===norm(author)));
 if(!match)return json({error:'Opera non identificata con certezza. Verifica titolo e autore.'},404);
 const source='https://openlibrary.org'+match.key;
 if(!env.OPENAI_API_KEY||!env.OPENAI_MODEL)return json({error:'Motore AI non configurato'},503);
 const response=await fetch('https://api.openai.com/v1/chat/completions',{method:'POST',headers:{Authorization:'Bearer '+env.OPENAI_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({model:env.OPENAI_MODEL,response_format:{type:'json_object'},messages:[{role:'system',content:'Sei un curatore letterario. I metadati identificano il libro ma non verificano la trama. In modalità discover usa soltanto una premessa senza spoiler, genere e stile; non rivelare svolte o finali. In modalità study distingui conoscenze non verificate da fatti documentati. Non inventare fonti. Scrivi in italiano, con parole originali, senza citazioni estese o ricostruzioni sostitutive. Non inventare capitoli o fonti. Dichiara limiti e incertezze. Restituisci JSON con summary, extended, biography, context, limitations (stringhe), chapters e characters (array di oggetti name,text), concepts (array di oggetti name,children, dove children è array di stringhe), quiz (array di 10 oggetti: name domanda, text soluzione motivata; per 4 domande oggettive aggiungi options array di 2-4 stringhe e correct indice intero da zero; per 6 domande aperte e interpretative ometti options e correct). Se opera ignota dichiaralo.'},{role:'user',content:JSON.stringify({title,author,mode,metadata:match})}]})});
 if(!response.ok)return json({error:'Errore del motore AI'},502);
 const raw=await response.json();const data=JSON.parse(raw.choices[0].message.content);if(typeof data.summary!=='string')return json({error:'Risposta AI non valida'},502);
 const book={id,mode,title:title.trim(),author:author.trim(),source,status:'Identità bibliografica riscontrata; contenuto AI non verificato',summary:data.summary,limitations:'Il catalogo conferma i metadati, non il contenuto. Non disponiamo di fonti testuali sufficienti per verificare capitoli e quiz.'};
 if(mode==='study')Object.assign(book,{extended:data.extended,biography:data.biography,context:data.context,characters:data.characters,concepts:data.concepts,chapters:[],quiz:[]});
 await env.DB.prepare('INSERT OR IGNORE INTO books(id,title,author,data) VALUES(?,?,?,?)').bind(id,book.title,book.author,JSON.stringify(book)).run();return json(book);}
 if(u.pathname==='/api/contribute'&&req.method==='POST'){
 const {id,proposal}=await req.json();if(typeof id!=='string'||typeof proposal!=='string'||proposal.length>3000||!proposal.trim())return json({error:'Contributo non valido'},400);
 if(!env.ADMIN_TOKEN||req.headers.get('Authorization')!=='Bearer '+env.ADMIN_TOKEN)return json({error:'Contributi in collaudo: accesso riservato'},403);
 await env.DB.prepare('INSERT INTO contributions(book_id,proposal) VALUES(?,?)').bind(id,proposal).run();return json({ok:true});}
 return json({error:'Percorso non trovato'},404);
 }catch(e){return json({error:'Operazione non riuscita'},500);}
}};