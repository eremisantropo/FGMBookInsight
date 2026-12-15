const library={title:'Braidense · Einaudi, 1963',url:'https://opac.braidense.it/bid/SBL0259868',type:'catalogo'};
const publisher={title:'Mondadori Education · Edizione scolastica',url:'https://www.mondadorieducation.it/catalogo/marcovaldo-0074759/',type:'editore'};
const toc={title:'Indice · Mondadori, edizione digitale 9788835727682',url:'https://www.perlego.com/it/book/4191473/marcovaldo-ovvero-le-stagioni-in-citt-pdf',type:'indice'};
const enc={title:'Treccani · Dizionario Biografico: Italo Calvino',url:'https://www.treccani.it/enciclopedia/italo-calvino_(Dizionario-Biografico)/',type:'enciclopedia'};
const critical={title:'Treccani · Enciclopedia Italiana: Italo Calvino',url:'https://www.treccani.it/enciclopedia/italo-calvino_(Enciclopedia-Italiana)/',type:'enciclopedia'};
const rai={title:'Rai Cultura · Italo Calvino',url:'https://www.raicultura.it/speciali/italocalvino',type:'didattica'};
const school={title:'WeSchool · Commento a Marcovaldo',url:'https://library.weschool.com/lezione/calvino-marcovaldo-riassunto-e-commento-2935.html',type:'didattica'};
const reading={title:'Rai Cultura · Lettura dell’ultimo racconto',url:'https://www.raicultura.it/letteratura/articoli/2018/12/Lorenzo-Pavolini-legge-I-figli-di-Babbo-Natale-di-Italo-Calvino-8f733359-db57-4216-9dea-a93eef22d055.html',type:'didattica'};
export const marcovaldo={
  title:'Marcovaldo ovvero le stagioni in città',author:'Italo Calvino',year:1963,
  sources:[library,publisher,toc,enc,critical,rai,school,reading],
  chapterLabel:'Racconti: 4 commentati su 20',
  sectionSources:{summary:[publisher.title,critical.title],whyRead:[critical.title],themes:[publisher.title],
    chapters:[toc.title,school.title,reading.title],context:[library.title,critical.title],
    biography:[enc.title,rai.title],characters:[publisher.title,school.title],
    concepts:[publisher.title,critical.title],quiz:[library.title,publisher.title,toc.title,reading.title]},
  discovery:{
    summary:'Marcovaldo attraversa le stagioni con lo sguardo di chi riesce a stupirsi anche lungo il tragitto per andare al lavoro. Ciò che per gli altri è sfondo può diventare per lui il principio di un’avventura.',
    whyRead:'I racconti sono brevi e accessibili, ma lasciano una domanda: che cosa smettiamo di vedere quando la città diventa un’abitudine?',
    themes:['Lo sguardo sulla natura','Lavoro e povertà','La città delle merci','Ironia e malinconia']
  },
  study:{
    summary:'Venti racconti accostano il desiderio di natura di un lavoratore e la quotidianità della città industriale. Il calendario ritorna, mentre cambiano le occasioni in cui il protagonista cerca di sottrarsi alla routine. Gli equivoci comici non cancellano la povertà e la solitudine che li accompagnano.',
    extended:'Gli episodi non costituiscono i capitoli di una sola trama. Per confrontarli, chiediti che cosa vede Marcovaldo, che cosa si aspetta e come l’ambiente urbano cambia l’esito di ogni tentativo. Nei racconti commentati qui, il contrasto coinvolge cibo, spazi pubblici, pubblicità e consumo.',
    context:'Il volume autonomo esce da Einaudi nel 1963. Il lavoro industriale, la pubblicità e la crescita dei consumi danno forma all’ambiente narrativo del boom economico. Non si assegna alla città narrata un’identità certa.',
    biography:'Italo Calvino (1923–1985) nasce a Cuba e cresce a Sanremo. Partecipa alla Resistenza, lavora per Einaudi e pubblica il suo primo romanzo, Il sentiero dei nidi di ragno, nel 1947.',
    characters:[
      {name:'Marcovaldo',description:'Manovale e padre di famiglia. L’attenzione per i segni naturali lo distingue da chi osserva la città per ragioni pratiche.'},
      {name:'Amadigi',description:'Spazzino del racconto d’apertura: Marcovaldo teme che arrivi ai funghi prima di lui.'}
    ],
    chapters:[
      {title:'Funghi in città',summary:'Marcovaldo scopre dei funghi in un’aiuola. Il raccolto si rivela pericoloso e l’incontro con la natura produce l’opposto dell’idillio che aveva immaginato.'},
      {title:'La villeggiatura in panchina',summary:'Nella calura estiva Marcovaldo cerca il riposo all’aperto. Il piccolo spazio pubblico non lo separa né dai rumori della città né dalla vita degli altri.'},
      {title:'Il bosco sull’autostrada',summary:'I figli, che non conoscono un bosco vero, scambiano per alberi i cartelloni pubblicitari: la città offre loro immagini della natura al posto della natura stessa.'},
      {title:'I figli di Babbo Natale',summary:'L’azienda manda Marcovaldo a distribuire regali. Un dono che permette di rompere gli altri giocattoli diventa a sua volta un prodotto da vendere.'}
    ],
    conceptMap:[
      {label:'Marcovaldo',children:['Lavoro e famiglia','Sguardo curioso','Routine urbana']},
      {label:'Natura e città',children:['Ciclo delle stagioni','Piccole tracce di natura','Spazio industriale']},
      {label:'Ironia e consumi',children:['Pubblicità','Equivoci','Desideri trasformati in merci']}
    ],
    quiz:[
      {question:'In quale anno uscì il volume autonomo di Einaudi?',options:['1947','1958','1963','1972'],answer:2,explanation:'La scheda della Braidense documenta l’edizione Einaudi del 1963.'},
      {question:'Come è composto il libro?',options:['Un’unica trama in venti capitoli','Venti racconti con un protagonista ricorrente','Un diario di viaggio','Una raccolta di poesie'],answer:1,explanation:'Mondadori Education descrive venti racconti ambientati in una città industriale.'},
      {question:'Qual è una tensione ricorrente del libro?',options:['Natura e vita industriale','Navigazione e commercio marittimo','Guerra medievale','Viaggi interplanetari'],answer:0,explanation:'L’attenzione del protagonista verso la natura si scontra con ritmi e abitudini della città.'},
      {question:'Quale racconto chiude la raccolta?',options:['La villeggiatura in panchina','Il bosco sull’autostrada','Funghi in città','I figli di Babbo Natale'],answer:3,explanation:'Rai Cultura identifica il racconto conclusivo.'}
    ],
    missing:['Questa scheda commenta 4 dei 20 racconti; non attribuisce contenuti non verificati agli altri 16.','La paginazione varia a seconda dell’edizione.','La lista dei personaggi non è esaustiva.']
  }
};
export const calvinoWorks=[
 ['Il sentiero dei nidi di ragno',1947],['Ultimo viene il corvo',1949],['Il visconte dimezzato',1952],
 ['Fiabe italiane',1956],['Il barone rampante',1957],['Il cavaliere inesistente',1959],
 [marcovaldo.title,1963],['Le cosmicomiche',1965],['Le città invisibili',1972],
 ['Se una notte d’inverno un viaggiatore',1979],['Palomar',1983]
].map(([title,year])=>({title,year}));
