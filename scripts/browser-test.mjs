import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {mkdtemp,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const require=createRequire(import.meta.url);
const {chromium}=require('playwright');
const origin=process.env.BOOK_TEST_ORIGIN||'http://127.0.0.1:8793';
const secret=process.env.BOOK_TEST_ADMIN;
if(!secret||!/^http:\/\/127\.0\.0\.1(?::\d+)?$/.test(origin))throw Error('Use only a loopback Worker with a temporary test admin token.');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
const page=await browser.newPage({viewport:{width:1100,height:850}});
const output=await mkdtemp(join(tmpdir(),'fgm-book-pdf-'));
const check=async(text,scope=page)=>await scope.getByText(text,{exact:false}).first().waitFor({timeout:20000});
const request=async(path,data,token)=>{
  const response=await page.request.fetch(origin+'/api/'+path,{method:data?'POST':'GET',headers:token?{Authorization:'Bearer '+token}:{},data});
  assert.ok(response.ok(), await response.text());
  return response.json();
};
try{
  await page.goto(origin);
  await page.locator('#author').fill('calvno');
  await page.getByRole('button',{name:'Cerca opere nel catalogo'}).click();
  await check('Il barone rampante',page.locator('#result'));
  await page.locator('#author').fill('');
  await page.locator('#title').fill('marcovlado');
  await page.getByRole('button',{name:/Scopri il libro/}).click();
  await check('Scopri il libro · senza spoiler',page.locator('#result'));
  assert.equal(await page.locator('#result').getByText(/Funghi in città/).count(),0);
  assert.equal(await page.locator('#result').getByText('Riassunto approfondito',{exact:true}).count(),0);
  await page.getByRole('button',{name:/Studia il libro/}).click();
  await check('Racconti: 4 commentati su 20',page.locator('#result'));
  const selections=[2,1,0,3];
  for(let i=0;i<selections.length;i++)await page.locator('input[name="question-'+i+'"][value="'+selections[i]+'"]').check();
  await page.getByRole('button',{name:'Consegna test'}).click();
  await page.getByRole('button',{name:'Calcola punteggio'}).click();
  await check('100/100',page.locator('#result'));
  assert.ok(await page.locator('#result').getByText(/Braidense/).count()>0);

  const saveButton=page.getByRole('button',{name:'Salva in biblioteca'});
  if(await saveButton.count())await saveButton.click();
  await check('Marcovaldo',page.locator('#books'));
  const listed=await request('library');
  const book=listed.find(b=>b.mode==='study'&&b.title.startsWith('Marcovaldo'));
  assert.ok(book);
  const pdfPath=process.env.BOOK_TEST_PDF||join(output,'Marcovaldo.pdf');
  await page.pdf({path:pdfPath,format:'A4',printBackground:true});
  assert.equal((await readFile(pdfPath)).subarray(0,5).toString(),'%PDF-');

  await page.getByText('Collaborazione e amministrazione',{exact:true}).click();
  await page.locator('#token').fill(secret);
  await page.getByRole('button',{name:'Apri pannello amministrativo'}).click();
  await page.locator('#admin input[placeholder="Nome collaboratore"]').fill('Collaudatore browser');
  await page.getByRole('button',{name:'Crea account e token'}).click();
  const issued=page.locator('#admin textarea');
  await issued.waitFor();const collaborator=await issued.inputValue();assert.match(collaborator,/^bi_[a-f0-9]{64}$/);
  const note='Verifica pubblicazione, prova '+Date.now();
  await page.locator('#token').fill(collaborator);
  await page.locator('textarea[placeholder="Correzione e motivazione"]').fill(note);
  await page.locator('input[placeholder="https://fonte…"]').fill('https://opac.braidense.it/bid/SBL0259868');
  await page.getByRole('button',{name:'Invia proposta'}).click();
  await check('Proposta ricevuta',page.locator('#status'));
  assert.equal((await request('revisions?bookId='+encodeURIComponent(book.id))).some(x=>x.text===note),false);

  await page.locator('#token').fill(secret);
  await page.getByRole('button',{name:'Apri pannello amministrativo'}).click();
  const proposal=page.locator('#admin section').filter({hasText:note});
  await proposal.getByRole('button',{name:'Approva e pubblica nota'}).click();
  const publicEntries=await request('revisions?bookId='+encodeURIComponent(book.id));
  assert.equal(publicEntries.some(x=>x.text===note),true);
  const real=await request('search?title=Orgoglio%20e%20pregiudizio&author=Jane%20Austen');
  console.log('real external catalog:',JSON.stringify({providers:real.providers,first:real.items[0]?.title,records:real.items.length}));
  const austen=real.items.find(x=>x.author==='Jane Austen');
  if(process.env.REQUIRE_EXTERNAL==='1')assert.ok(austen);
  if(austen){
    const broader=await request('analyze',{title:austen.title,author:austen.author,mode:'study',key:austen.key});
    assert.equal(broader.author,'Jane Austen');
    assert.deepEqual(broader.chapters,[]);
    console.log('Non-curated study confirmed; cited encyclopedia extract:',Boolean(broader.context));
  }
  console.log('Browser passed: typo, author-only, spoiler separation, study, 100/100, save, PDF, scoped contributor, human approval');
}finally{await browser.close();}
