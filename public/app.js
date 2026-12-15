const $=id=>document.getElementById(id);
function el(tag,txt,parent){
  const n=document.createElement(tag);if(txt!=null)n.textContent=String(txt);if(parent)parent.append(n);return n;
}
function sourceLink(parent,text,link){
  try{const u=new URL(link);if(u.protocol!=='https:'||u.username||u.password)return;
    const a=el('a',text,parent);a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';
  }catch{}
}
const status=message=>{$('status').textContent=message;};
async function api(path,body,protectedRoute=false){
  const hasBody=body!==undefined, headers={};
  if(hasBody)headers['Content-Type']='application/json';
  const token=$('token').value.trim();
  if(protectedRoute&&token)headers.Authorization='Bearer '+token;
  const r=await fetch('/api/'+path,{method:hasBody?'POST':'GET',headers,body:hasBody?JSON.stringify(body):undefined});
  let d;try{d=await r.json();}catch{throw Error('Risposta del servizio non disponibile.');}
  if(!r.ok)throw Error(d.error||'Errore');return d;
}
function add(parent,label,fn){
  const b=el('button',label,parent);b.type='button';
  b.onclick=async()=>{b.disabled=true;try{await fn();}catch(e){status(e.message);}finally{b.disabled=false;}};return b;
}
function bibliography(b,parent){
  const sources=(b.sources??[]).map(s=>typeof s==='string'?{title:s,url:s}:s);
  if(!sources.length)return;
  const block=el('section',null,parent);el('h2','Fonti e verifica',block);
  const items=el('ul',null,block);
  for(const s of sources)sourceLink(el('li',null,items),s.title,s.url);
}
async function render(b){
  const root=$('result');root.replaceChildren();
  el('h2',b.title+' — '+b.author,root);
  el('p',[b.year,b.status].filter(Boolean).join(' · '),root);
  const nav=el('nav',null,root);
  add(nav,'Stampa / Salva PDF',()=>window.print());
  if(!b.saved&&b.workKey)add(nav,'Salva in biblioteca',async()=>{
    await api('save',{title:b.title,author:b.author,mode:b.mode,key:b.workKey},true);
    if(!root.contains(nav))return;
    status('Scheda salvata nella biblioteca condivisa.');
    await render({...b,saved:true});library();
  });
  const section=name=>{const s=el('section',null,root);el('h2',name,s);return s;};
  const text=(s,value)=>el('p',typeof value==='string'&&value?value:'Non verificato: informazioni insufficienti.',s);
  const cite=(s,key)=>{const a=b.sectionSources?.[key];if(a?.length)el('p','Fonti: '+a.join('; '),s).className='muted';};
  if(b.mode==='discover'){
    const s=section('Scopri il libro · senza spoiler');
    text(s,b.summary);if(b.whyRead)text(s,b.whyRead);
    if(b.themes?.length)el('p',b.themes.join(' · '),s);
    cite(s,'summary');text(s,b.limitations);bibliography(b,root);return;
  }
  for(const [key,name] of [['summary','In breve'],['extended','Studio approfondito'],['chapters',b.chapterLabel??'Capitoli o unità narrative'],
    ['characters','Personaggi'],['concepts','Mappa concettuale'],['biography','Autore'],['context','Contesto storico'],['limitations','Limiti e attendibilità']]){
    const s=section(name),v=b[key];
    if(key==='concepts'&&Array.isArray(v)&&v.length){
      const map=el('div',null,s);map.className='map';
      for(const c of v){const d=el('details',null,map);d.open=true;d.className='branch';
        el('summary',c.name,d);for(const child of c.children??[])el('div',child,d).className='leaf';}
    }else if(Array.isArray(v)&&v.length){
      for(const c of v){el('h3',c.name,s);text(s,c.text);}
    }else text(s,v);
    cite(s,key);
  }
  window.renderAssessment(b,root);
  bibliography(b,root);
  if(b.saved){
    const history=section('Revisioni approvate');
    const box=el('div','Caricamento…',history);
    api('revisions?bookId='+encodeURIComponent(b.id)).then(all=>{
      box.replaceChildren();if(!all.length)el('p','Nessuna revisione approvata.',box);
      for(const v of all){el('p',v.text,box);sourceLink(box,'Fonte · '+v.published,v.source);}
    }).catch(()=>{box.textContent='Storico non disponibile.';});
    const contribute=section('Proponi una correzione');contribute.className='no-print';
    el('p','Inserisci il token nella sezione Collaborazione. La proposta non è pubblica prima dell’approvazione.',contribute);
    const t=el('textarea',null,contribute);t.placeholder='Correzione e motivazione';t.maxLength=3000;
    const u=el('input',null,contribute);u.type='url';u.placeholder='https://fonte…';u.maxLength=600;
    add(contribute,'Invia proposta',async()=>{
      await api('proposals',{bookId:b.id,text:t.value,source:u.value},true);
      t.value='';u.value='';status('Proposta ricevuta, in attesa di revisione.');
    });
  }
}
async function library(){
  try{
    const list=await api('library'),target=$('books');
    target.replaceChildren();
    if(!list.length)el('p','La biblioteca è ancora vuota.',target);
    for(const b of list)add(target,b.title+' · '+b.author+(b.mode==='discover'?' · Scoperta':' · Studio (spoiler)'),async()=>{
      await render(await api('book?id='+encodeURIComponent(b.id)));status('');
    });
  }catch(e){$('books').textContent=e.message;}
}
function candidates(items,mode){
  const root=$('result');root.replaceChildren();
  status(items.length?'Scegli l’opera dai risultati.':'Nessuna corrispondenza nel catalogo interrogato.');
  for(const b of items){
    const s=el('section',null,root);el('h3',b.title,s);el('p',[b.author,b.year].filter(Boolean).join(' · '),s);
    if(b.sources?.[0])sourceLink(el('p',null,s),b.sources[0].title,b.sources[0].url);
    add(s,'Apri scheda',()=>analyze(mode,b));
  }
}
async function analyze(mode,selected){
  const title=selected?.title??$('title').value,author=selected?.author??$('author').value;
  status('Ricerca in corso…');
  const response=await api('analyze',{title,author,mode,key:selected?.key??null});
  if(response.choose){candidates(response.candidates,mode);return;}
  if(title.trim()&&title.trim().toLocaleLowerCase('it')!==response.title.toLocaleLowerCase('it'))
    status('Opera riconosciuta: '+response.title+' di '+response.author+'.');
  else status('');
  await render(response);
}
$('search').onsubmit=async e=>{
  e.preventDefault();const button=e.submitter??e.currentTarget.querySelector('button[name=mode]');
  const nodes=[...e.currentTarget.querySelectorAll('button')];nodes.forEach(x=>x.disabled=true);
  try{await analyze(button.value||'discover');}catch(error){status(error.message);}
  finally{nodes.forEach(x=>x.disabled=false);}
};
$('catalog').onclick=async()=>{
  status('Ricerca nel catalogo…');
  try{const data=await api('search?'+new URLSearchParams({title:$('title').value,author:$('author').value}));
    candidates(data.items,'discover');if(!data.items.length&&data.providers?.openLibrary!==200)status('Catalogo esterno non disponibile e nessun risultato nella selezione locale.');
  }catch(e){status(e.message);}
};
async function adminPanel(){
  const target=$('admin');target.replaceChildren();const results=el('div','Accesso in corso…',target);
  try{
    const [people,queue]=await Promise.all([api('admin/collaborators',undefined,true),api('admin/proposals',undefined,true)]);
    results.replaceChildren();
    el('h3','Collaboratori',results);
    const name=el('input',null,results);name.placeholder='Nome collaboratore';name.maxLength=80;
    add(results,'Crea account e token',async()=>{
      const newAccount=await api('admin/collaborators',{name:name.value},true);
      const note=el('div','Copia il token ora: non sarà mostrato di nuovo.',results);
      const issued=el('textarea',newAccount.token,note);issued.readOnly=true;
    });
    for(const person of people){
      const row=el('p',person.name+(person.revoked?' (revocato)':''),results);
      if(!person.revoked)add(row,'Revoca accesso',async()=>{
        if(window.confirm('Revocare l’accesso di questo collaboratore?')){await api('admin/revoke',{id:person.id},true);await adminPanel();}
      });
    }
    el('h3','Coda di moderazione',results);
    if(!queue.length)el('p','Nessuna proposta in attesa.',results);
    for(const p of queue){
      const box=el('section',null,results);
      el('h4',p.title+' · '+(p.collaborator??'Curatore'),box);el('p',p.text,box);sourceLink(box,'Fonte proposta',p.source);
      for(const [label,decision] of [['Approva e pubblica nota','approved'],['Rifiuta','rejected']])add(box,label,async()=>{
        await api('admin/review',{id:p.id,decision},true);await adminPanel();
      });
    }
  }catch(e){results.textContent=e.message;}
}
$('openAdmin').onclick=adminPanel;
library();
