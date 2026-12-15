import {adminAccess,bearer,hashToken,hex,fits,httpsSource,readJson} from './http.js';
const routes = new Set(['/api/revisions','/api/proposals','/api/admin/proposals','/api/admin/review','/api/admin/collaborators','/api/admin/revoke']);
export async function routeCollaboration(req,env,json){
  const url=new URL(req.url),path=url.pathname,method=req.method;
  if(!routes.has(path))return null;
  if(!env.DB)return json({error:'Database non disponibile'},503);
  const db=env.DB;
  if(path==='/api/revisions'){
    const id=url.searchParams.get('bookId');
    if(method!=='GET')return json({error:'Metodo non consentito'},405);
    if(!fits(id,1,240))return json({error:'Identificativo opera non valido'},400);
    const {results}=await db.prepare('SELECT proposal_id AS id,text,source,published FROM fgm_revisions WHERE book_id=? ORDER BY proposal_id DESC LIMIT 50').bind(id).all();
    return json(results);
  }
  if(typeof env.ADMIN_TOKEN!=='string'||!env.ADMIN_TOKEN.trim())return json({error:'Scrittura non configurata'},503);
  const token=bearer(req);
  if(!token)return json({error:'Accesso richiesto'},401);
  const admin=await adminAccess(req,env);
  if(path==='/api/proposals'){
    if(method!=='POST')return json({error:'Metodo non consentito'},405);
    const author=admin?null:/^bi_[0-9a-f]{64}$/.test(token)?await db.prepare('SELECT id FROM fgm_collaborators WHERE token_hash=? AND revoked IS NULL').bind(await hashToken(token)).first():null;
    if(!admin&&!author)return json({error:'Accesso non autorizzato'},403);
    const d=await readJson(req),source=httpsSource(d?.source);
    if(!fits(d?.bookId,1,240)||!fits(d?.text,10,3000)||!source)return json({error:'Indica opera, correzione e fonte HTTPS'},400);
    const q=await db.prepare('INSERT INTO fgm_proposals(book_id,contributor_id,text,source) SELECT id,?,?,? FROM books WHERE id=? AND (? IS NULL OR EXISTS (SELECT 1 FROM fgm_collaborators WHERE id=? AND revoked IS NULL))')
      .bind(author?.id??null,d.text.trim(),source,d.bookId.trim(),author?.id??null,author?.id??null).run();
    return q.meta.changes?json({ok:true,id:q.meta.last_row_id,status:'pending'},201):json({error:'Opera o account non disponibile'},404);
  }
  if(!admin)return json({error:'Accesso riservato agli amministratori'},403);
  if(path==='/api/admin/collaborators'&&method==='GET'){
    const {results}=await db.prepare('SELECT id,name,created,revoked FROM fgm_collaborators ORDER BY created DESC LIMIT 100').all();return json(results);
  }
  if(path==='/api/admin/collaborators'&&method==='POST'){
    const d=await readJson(req);if(!fits(d?.name,2,80))return json({error:'Nome non valido'},400);
    const id=crypto.randomUUID(),token='bi_'+hex(crypto.getRandomValues(new Uint8Array(32)));
    await db.prepare('INSERT INTO fgm_collaborators(id,name,token_hash) VALUES(?,?,?)').bind(id,d.name.trim(),await hashToken(token)).run();
    return json({id,name:d.name.trim(),token},201);
  }
  if(path==='/api/admin/revoke'&&method==='POST'){
    const d=await readJson(req);if(!fits(d?.id,36,36))return json({error:'Identificativo non valido'},400);
    const q=await db.prepare('UPDATE fgm_collaborators SET revoked=CURRENT_TIMESTAMP WHERE id=? AND revoked IS NULL').bind(d.id).run();
    return q.meta.changes?json({ok:true}):json({error:'Collaboratore non trovato o già revocato'},404);
  }
  if(path==='/api/admin/proposals'&&method==='GET'){
    const status=url.searchParams.get('status')||'pending';if(!['pending','approved','rejected'].includes(status))return json({error:'Stato non valido'},400);
    const {results}=await db.prepare('SELECT p.id,p.book_id AS bookId,p.text,p.source,p.status,p.created,p.reviewed,c.name AS collaborator,b.title,b.author FROM fgm_proposals p JOIN books b ON p.book_id=b.id LEFT JOIN fgm_collaborators c ON p.contributor_id=c.id WHERE p.status=? ORDER BY p.id DESC LIMIT 100').bind(status).all();
    return json(results);
  }
  if(path==='/api/admin/review'&&method==='POST'){
    const d=await readJson(req);if(!Number.isSafeInteger(d?.id)||d.id<1||!['approved','rejected'].includes(d?.decision))return json({error:'Revisione non valida'},400);
    const q=await db.prepare("UPDATE fgm_proposals SET status=?,reviewed=CURRENT_TIMESTAMP WHERE id=? AND status='pending'").bind(d.decision,d.id).run();
    return q.meta.changes?json({ok:true}):json({error:'Proposta non trovata o già valutata'},409);
  }
  return json({error:'Metodo non consentito'},405);
}
