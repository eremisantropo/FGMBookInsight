window.renderAssessment=function(book,root){
 const make=(tag,text,parent)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;parent.append(e);return e};
 const s=make('section',null,root);make('h2','Mettiti alla prova',s);
 const qs=(Array.isArray(book.quiz)?book.quiz:[]).filter(q=>typeof q.name==='string'&&typeof q.text==='string');
 if(!qs.length){make('p','Test non disponibile per questa opera.',s);return}
 make('p','Rispondi prima di consultare le soluzioni. Le risposte aperte sono valutate tramite autovalutazione guidata.',s);
 const form=make('div',null,s), rows=[];
 qs.forEach((q,i)=>{const block=make('div',null,form);make('h3',(i+1)+'. '+q.name,block);
 const objective=Array.isArray(q.options)&&q.options.length>=2&&Number.isInteger(q.correct)&&q.correct>=0&&q.correct<q.options.length;
 let inputs=[],answer;
 if(objective){q.options.forEach((option,j)=>{const label=make('label',null,block);const radio=make('input',null,label);radio.type='radio';radio.name='question-'+i;radio.value=j;radio.style.width='auto';label.append(document.createTextNode(' '+option));inputs.push(radio)})}else{answer=make('textarea',null,block);answer.rows=4;answer.placeholder='Scrivi la tua risposta';}
 rows.push({q,block,objective,inputs,answer});
 });
 const submit=make('button','Consegna test',s), feedback=make('div',null,s);
 submit.onclick=()=>{if(rows.some(r=>r.objective?!r.inputs.some(x=>x.checked):!r.answer.value.trim())){feedback.textContent='Rispondi a tutte le domande prima di consegnare.';return}submit.disabled=true;feedback.replaceChildren();let correct=0;const ratings=[];
 for(const r of rows){const f=make('div',null,r.block);make('p','Soluzione di riferimento: '+r.q.text,f);if(r.objective){const ok=Number(r.inputs.find(x=>x.checked).value)===r.q.correct;correct+=Number(ok);make('p',ok?'Risposta corretta':'Risposta errata',f);r.inputs.forEach(x=>x.disabled=true)}else{r.answer.readOnly=true;make('label','Confronta la tua risposta: correttezza, comprensione e chiarezza (0–10)',f);const select=make('select',null,f);for(let i=0;i<=10;i++){const o=make('option',String(i),select);o.value=i}ratings.push(select)}}
 const finish=make('button','Calcola punteggio',feedback);finish.onclick=()=>{const n=rows.filter(r=>r.objective).length;const a=n?correct/n:0,b=ratings.length?ratings.reduce((sum,x)=>sum+Number(x.value),0)/(10*ratings.length):0;const score=Math.round(100*(n&&ratings.length?.4*a+.6*b:n?a:b));let result=feedback.querySelector('output');if(!result)result=make('output',null,feedback);result.textContent=' Punteggio: '+score+'/100 — '+(ratings.length?'autovalutazione guidata':'valutazione oggettiva');try{const history=JSON.parse(localStorage.getItem('fgm-assessment')||'[]');history.push({title:book.title,author:book.author,score,date:new Date().toISOString()});localStorage.setItem('fgm-assessment',JSON.stringify(history.slice(-100)))}catch{}finish.disabled=true;};
 };
};