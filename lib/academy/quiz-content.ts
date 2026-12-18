// Bake My Cake Academy quiz: every text a participant reads and every scoring rule.
// Eight knowledge questions written by Bake My Cake, on photos of our own cakes (one right answer
// each, explained after the answer, two per area), then five questions about the person, taken from the first quiz:
// they qualify the lead (how often, how sure, what for, how serious). The result shows the score,
// the level and the wrong answers with their explanation; nothing else.
// Italian only for now: the Academy and its ads are in Italian.

export const QUIZ_VERSION = 'academy-q3-2026-12';
export const PRIVACY_NOTICE_VERSION = 'academy-privacy-draft-2026-12-14';

export type AreaKey = 'basi' | 'cottura' | 'decorazione' | 'evento';
export type Letter = 'A' | 'B' | 'C' | 'D' | 'E';

export interface KnowledgeQuestion {
  id: string;
  kind: 'knowledge';
  area: AreaKey;
  correct: Letter;
  image: string;
  imageAlt: string;
  caption: string;
  title: string;
  answers: string[];
  explain: string;
}

export interface ProfileQuestion {
  id: 'baking_frequency' | 'result_consistency' | 'primary_goal' | 'learning_intent' | 'country';
  kind: 'profile';
  intro?: string;
  title: string;
  answers: string[];
}

export type Question = KnowledgeQuestion | ProfileQuestion;

export const LETTERS: Letter[] = ['A', 'B', 'C', 'D', 'E'];

export const LANDING = {
  brand: 'Bake My Cake Academy',
  headline: 'Quanto ne sai davvero di pasticceria?',
  subtitle:
    '8 domande per mettere alla prova le tue conoscenze, dalla preparazione alla decorazione delle torte.',
  benefits: [
    'Domande vere, sulle foto delle nostre torte.',
    'Il tuo punteggio e il tuo livello, subito.',
    'Le risposte giuste, con la spiegazione della pasticcera, via email.',
    'In regalo: la nostra ricetta delle palline di Natale di zucchero, in PDF.',
  ],
  trust: ['Gratuito', '3 minuti', 'Dal principiante alla professionista'],
  cta: 'Inizia il test',
  hero: { src: '/images/academy/iryna.jpg', alt: 'Iryna, fondatrice di Bake My Cake, con una sua torta dorata', caption: 'Iryna, fondatrice di Bake My Cake' },
  gallery: [
    { src: '/images/academy/school-masterclass.jpg', alt: 'Una masterclass nel laboratorio di Bake My Cake' },
    { src: '/images/academy/school-hands.jpg', alt: 'Cupcake al cioccolato decorati a mano' },
    { src: '/images/academy/lambeth-wedding.jpg', alt: 'Torta nuziale a tre piani in stile Lambeth' },
  ],
  galleryCaption: 'Dal nostro laboratorio di Massagno',
};

export const AREAS: Record<AreaKey, { label: string }> = {
  basi: { label: 'Impasti e basi' },
  cottura: { label: 'Cottura e riposo' },
  decorazione: { label: 'Creme e decorazione' },
  evento: { label: 'Torte da evento' },
};
export const AREA_ORDER: AreaKey[] = ['basi', 'cottura', 'decorazione', 'evento'];

export const QUESTIONS: Question[] = [
  { id: 'k_air', kind: 'knowledge', area: 'basi', correct: 'B',
    image: '/images/academy/q01.jpg', imageAlt: 'Una fetta di torta alla vaniglia con strati di pan di Spagna e crema', caption: 'Torta alla vaniglia · pan di Spagna e crema Chantilly',
    title: 'Che cosa permette al pan di Spagna classico di lievitare senza l’aggiunta di lievito?',
    answers: [
      'Lo zucchero.',
      'L’aria incorporata durante la montatura delle uova.',
      'L’alta temperatura del forno.',
      'La farina.',
    ],
    explain: 'Montando a lungo le uova si formano tantissime bollicine d’aria: in forno si espandono e fanno crescere l’impasto. Per questo la farina si incorpora piano, a mano, senza smontare la massa.' },

  { id: 'k_cutting', kind: 'knowledge', area: 'cottura', correct: 'C',
    image: '/images/academy/q02.jpg', imageAlt: 'Torta di carote a strati con crema al formaggio e granella', caption: 'Torta di carote · strati tagliati e farciti',
    title: 'Si può tagliare il pan di Spagna in strati subito dopo la cottura?',
    answers: [
      'Sì, quando è ancora caldo.',
      'Sì, appena si raffredda.',
      'È meglio lasciarlo riposare per qualche ora, affinché la sua struttura si stabilizzi.',
      'Sì, se si utilizza un coltello apposito.',
    ],
    explain: 'Appena cotto, l’interno è ancora fragile e si sbriciola sotto il coltello. Dopo qualche ora di riposo, ben coperto, la mollica si assesta e si taglia in strati netti e regolari.' },

  { id: 'k_soda', kind: 'knowledge', area: 'basi', correct: 'C',
    image: '/images/academy/q06.jpg', imageAlt: 'Cupcake al cioccolato decorati con succulente in crema al burro', caption: 'Cupcake al cioccolato · succulente in crema al burro',
    title: 'Qual è la differenza tra il bicarbonato di sodio e il lievito per dolci?',
    answers: [
      'Il bicarbonato ha sempre un effetto lievitante più forte.',
      'Non c’è alcuna differenza.',
      'Il bicarbonato necessita di un ingrediente acido, mentre il lievito per dolci lo contiene già.',
      'Il bicarbonato si utilizza solo per le torte al cioccolato.',
    ],
    explain: 'Il bicarbonato sviluppa gas solo a contatto con un acido, come yogurt, latticello, cacao naturale o miele. Il lievito per dolci contiene già sia il bicarbonato sia l’acido.' },

  { id: 'k_settle', kind: 'knowledge', area: 'decorazione', correct: 'D',
    image: '/images/academy/lambeth-wedding.jpg', imageAlt: 'Torta nuziale a tre piani in stile Lambeth, decorata in crema al burro', caption: 'Torta nuziale in stile Lambeth · crema al burro',
    title: 'Quando è meglio stuccare e decorare una torta dopo averla assemblata?',
    answers: [
      'Subito dopo l’assemblaggio.',
      'Dopo 30 minuti.',
      'Dopo 1–2 ore.',
      'Dopo averla lasciata stabilizzare in frigorifero per 10–12 ore, preferibilmente per tutta la notte.',
    ],
    explain: 'Appena montata, la torta si assesta ancora: gli strati scendono e la crema si sposta. Dopo una notte in frigo è compatta, e la stuccatura resta dritta e liscia, senza rigonfiamenti sui bordi.' },

  { id: 'k_oven', kind: 'knowledge', area: 'cottura', correct: 'C',
    image: '/images/academy/school-masterclass.jpg', imageAlt: 'Una masterclass nel laboratorio di Bake My Cake', caption: 'Una masterclass nel nostro laboratorio',
    title: 'Perché è sconsigliato aprire il forno all’inizio della cottura del pan di Spagna?',
    answers: [
      'Perché il pan di Spagna potrebbe seccarsi.',
      'Perché potrebbe dorarsi in modo non uniforme.',
      'Perché il pan di Spagna potrebbe sgonfiarsi.',
      'Perché potrebbero formarsi delle crepe sulla superficie.',
    ],
    explain: 'Nei primi minuti l’impasto sta in piedi solo grazie all’aria delle uova. Se entra aria fredda, le bollicine si contraggono prima che la struttura si fissi e il pan di Spagna si sgonfia.' },

  { id: 'k_supports', kind: 'knowledge', area: 'evento', correct: 'C',
    image: '/images/academy/q05.jpg', imageAlt: 'Torta nuziale a tre piani semi-naked con fiori freschi', caption: 'Torta a tre piani in stile semi-naked',
    title: 'A cosa servono i supporti interni nelle torte a più piani?',
    answers: [
      'A tenere uniti gli strati di pan di Spagna.',
      'A facilitare il taglio della torta.',
      'A evitare che il peso dei piani superiori deformi quelli inferiori.',
      'A far raffreddare la torta più velocemente.',
    ],
    explain: 'Pan di Spagna e crema non reggono il peso di un altro piano. I supporti, tagliati all’altezza esatta del piano di sotto, portano il peso fino alla base, così i piani inferiori non si schiacciano.' },

  { id: 'k_undercoat', kind: 'knowledge', area: 'decorazione', correct: 'C',
    image: '/images/academy/q09.jpg', imageAlt: 'Torta di compleanno con leone, elefante e tigre modellati in pasta di zucchero', caption: 'Torta Safari Friends · figure in pasta di zucchero',
    title: 'Quale crema è più indicata per stuccare una torta prima di rivestirla con la pasta di zucchero?',
    answers: [
      'Panna montata.',
      'Crema pasticcera.',
      'Ganache al cioccolato o crema al burro stabile.',
      'Crema a base di Philadelphia.',
    ],
    explain: 'La pasta di zucchero è pesante e mostra ogni difetto. Ganache e crema al burro in frigo diventano sode e lisce e la reggono. Panna e creme morbide cedono, e l’umidità fa sudare la pasta di zucchero.' },

  { id: 'k_modelling', kind: 'knowledge', area: 'evento', correct: 'B',
    image: '/images/academy/q08.jpg', imageAlt: 'Torta azzurra a due piani con orsetto, nuvole e mongolfiere', caption: 'Sweet Sky Cake · orsetto e nuvole modellati a mano',
    title: 'Qual è la principale differenza tra il cioccolato plastico e la pasta di zucchero?',
    answers: [
      'Soltanto il colore.',
      'Il cioccolato plastico è a base di cioccolato, mentre la pasta di zucchero è a base di zucchero.',
      'Il cioccolato plastico non può essere utilizzato per modellare delle figure.',
      'Non c’è alcuna differenza.',
    ],
    explain: 'Il cioccolato plastico è cioccolato con sciroppo di glucosio: sa di cioccolato e si ammorbidisce col calore delle mani. La pasta di zucchero è quasi solo zucchero: più elastica, si stende più sottile.' },

  // ---- About the person (wording from the first quiz) ----
  { id: 'baking_frequency', kind: 'profile', intro: 'Ora qualche domanda su di te.',
    title: 'Quanto spesso prepari torte e dolci?',
    answers: [
      'Sto iniziando adesso.',
      'Qualche volta al mese.',
      'Una o due volte alla settimana.',
      'Più volte alla settimana.',
    ] },
  { id: 'result_consistency', kind: 'profile',
    title: 'Quanto spesso riesci a ottenere il risultato che desideri?',
    answers: [
      'Raramente.',
      'A volte.',
      'Quasi sempre.',
      'Riesco a ottenere risultati costanti.',
    ] },
  { id: 'primary_goal', kind: 'profile',
    title: 'Qual è il tuo obiettivo principale in pasticceria?',
    answers: [
      'Preparare dolci speciali per la mia famiglia, i miei figli e le persone che amo.',
      'Migliorare le mie capacità e coltivare la mia passione.',
      'Trasformare la mia passione in un guadagno extra.',
      'Lavorare nel settore della pasticceria.',
      'Far crescere la mia attività e guadagnare di più.',
    ] },
  { id: 'learning_intent', kind: 'profile',
    title: 'Come immagini il tuo percorso in pasticceria nei prossimi tre mesi?',
    answers: [
      'Vorrei continuare a divertirmi senza impegni.',
      'Mi piacerebbe imparare qualcosa di nuovo quando avrò tempo.',
      'Vorrei dedicare del tempo a migliorare seriamente le mie capacità.',
      'Sto cercando un percorso strutturato per sviluppare le mie competenze.',
    ] },
  { id: 'country', kind: 'profile', title: 'In quale paese vivi?',
    answers: ['Italia.', 'Svizzera.', 'Altro paese europeo.', 'Altro paese.'] },
];

export const KNOWLEDGE = QUESTIONS.filter((q): q is KnowledgeQuestion => q.kind === 'knowledge');

export const QUIZ_UI = {
  back: 'Indietro',
  next: 'Continua',
  finish: 'Vedi il risultato',
  counter: (n: number, total: number) => `Domanda ${n} di ${total}`,
};

// Level by right answers out of 8: up to 2, 4, 6, 8.
export const LEVELS = [
  { key: 'Beginner', maxCorrect: 2, label: 'Primi passi' },
  { key: 'Passionate Baker', maxCorrect: 4, label: 'Buona base' },
  { key: 'Advanced Baker', maxCorrect: 6, label: 'Livello avanzato' },
  { key: 'Experienced Baker', maxCorrect: 8, label: 'Livello esperto' },
] as const;

// Stored labels (English, for the admin side).
export const LABELS = {
  primary_goal: { A: 'Family & Loved Ones', B: 'Personal Passion', C: 'Additional Income', D: 'Professional Career', E: 'Business Growth' } as Record<string, string>,
  country: { A: 'Italy', B: 'Switzerland', C: 'Other European country', D: 'Other country' } as Record<string, string>,
  baking_frequency: { A: 'Just starting', B: 'A few times a month', C: '1–2 times a week', D: 'Several times a week' } as Record<string, string>,
  result_consistency: { A: 'Rarely', B: 'Sometimes', C: 'Almost always', D: 'Consistent results' } as Record<string, string>,
  learning_intent: { A: 'Just for fun', B: 'Something new, when there is time', C: 'Wants to improve seriously', D: 'Looking for a structured course' } as Record<string, string>,
};

// Who is a lead for paid courses, from what the person says about themselves (not the score):
// High = looking for a structured course, or wants to improve seriously with a commercial goal
// (extra income, career, business). Medium = wants to improve seriously, has a commercial goal,
// or bakes every week. Low = the rest.
export const LEAD_RULES = {
  commercialGoals: ['C', 'D', 'E'],
  structuredCourse: 'D',
  serious: 'C',
  weeklyBaker: ['C', 'D'],
};

export type ProfileKey = 'creativa' | 'famiglia' | 'appassionata' | 'futura' | 'imprenditrice';

// The profile is stored for the admin side, never shown to the person.
export const USER_PROFILES: Record<ProfileKey, string> = {
  creativa: 'Creative',
  famiglia: 'Family baker',
  appassionata: 'Passionate hobbyist',
  futura: 'Aspiring professional',
  imprenditrice: 'Business owner',
};

// Their goal, as shown on the result.
export const GOALS: Record<string, string> = {
  A: 'Dolci speciali per le persone che ami',
  B: 'Coltivare la tua passione',
  C: 'Un guadagno extra con la tua passione',
  D: 'Lavorare nel settore della pasticceria',
  E: 'Far crescere la tua attività',
};


// ---------- Screens ----------
export const EMAIL_UI = {
  title: 'Il tuo risultato è pronto!',
  text: 'Lascia la tua email: qui vedi subito il punteggio, e ti mandiamo le risposte giuste con la spiegazione di ogni domanda, insieme alla nostra ricetta.',
  listTitle: 'Riceverai gratuitamente:',
  list: [
    'Il tuo punteggio e il tuo livello.',
    'Il risultato per ogni area.',
    'Le risposte giuste, con la spiegazione di ogni domanda.',
    'In regalo, la ricetta delle palline di Natale di zucchero (PDF).',
  ],
  image: { src: '/images/academy/school-hands.jpg', alt: 'Cupcake al cioccolato decorati a mano nel laboratorio di Bake My Cake' },
  label: 'Il tuo indirizzo email',
  placeholder: 'nome@esempio.it',
  cta: 'Vedi il mio risultato',
  sending: 'Prepariamo il tuo risultato…',
  privacyBefore: 'Dichiaro di aver letto l’',
  privacyLink: 'informativa sulla privacy',
  privacyAfter: ' sul trattamento dei miei dati per il test e l’invio del mio risultato.',
  privacyRequired: 'Per ricevere il risultato conferma di aver letto l’informativa sulla privacy.',
  marketing: 'Desidero ricevere consigli, novità e informazioni sui corsi della Bake My Cake Academy.',
  invalid: 'Controlla l’indirizzo email: sembra incompleto.',
  failed: 'Qualcosa non ha funzionato. Riprova tra un momento.',
};

export const REPORT_UI = {
  emailSent: (email: string) => `Le risposte giuste, con la spiegazione di ogni domanda, e la ricetta in PDF sono nella tua email: ti abbiamo scritto a ${email}. Se non la trovi, guarda anche nello spam.`,
  emailNotSent: 'Non siamo riusciti a inviarti l’email adesso: ti scriveremo appena possibile con le risposte, le spiegazioni e la ricetta.',
  scoreEyebrow: 'Il tuo punteggio',
  scoreOf: (n: number, total: number) => `${n} su ${total}`,
  level: 'Il tuo livello',
  goal: 'Il tuo obiettivo',
  areas: 'Le tue aree',
  areaValue: (right: number, of: number) => `${right} su ${of}`,
  review: 'Le risposte, con la spiegazione',
  yourAnswer: 'La tua risposta',
  rightAnswer: 'Risposta giusta',
  recipeTitle: 'In allegato, la nostra ricetta',
  recipe: 'Le palline di Natale di zucchero, trasparenti come il vetro, senza isomalto: ingredienti, procedimento e il punto giusto di cottura. La trovi in PDF in fondo a questa email.',
  academyTitle: 'Bake My Cake Academy',
  academy: 'Stiamo preparando i corsi della Bake My Cake Academy nel nostro laboratorio di Massagno. Se hai scelto di ricevere le nostre novità, sarai tra le prime a saperlo.',
  notice: 'Il punteggio riguarda le 8 domande di conoscenza del test: è un’indicazione, non una valutazione certificata.',
  closing: ['Continua a coltivare la tua passione, un passo alla volta.', 'Un caro saluto,', 'Iryna e il team di Bake My Cake'],
  restart: 'Rifai il test',
};

export const EMAIL_SUBJECT = 'Il tuo risultato del test, e la ricetta delle palline di zucchero';

// Sent with every result email. The file lives next to the code (not in public/), so it
// can only be had by doing the quiz.
export const RECIPE_PDF = {
  path: 'lib/academy/assets/Palline-di-Natale-di-zucchero-BakeMyCake.pdf',
  filename: 'Palline-di-Natale-di-zucchero-BakeMyCake.pdf',
};

export const PRIVACY = {
  title: 'Informativa sulla privacy',
  // DRAFT, carried over from the first quiz: Bake My Cake must review and approve it.
  body: [
    'Titolare del trattamento: Bake My Cake Sagl, Via Selva 4, 6900 Massagno (Svizzera), info@bakemycakelugano.ch.',
    'Dati raccolti: le tue risposte al test, il tuo indirizzo email, le tue scelte sul consenso e la provenienza della visita (ad esempio il link di Instagram da cui arrivi). Per migliorare il test registriamo anche, in forma anonima, a quale domanda arrivi e quanto tempo impieghi, senza cookie. Non raccogliamo nome, telefono o altri dati non necessari.',
    'Finalità: usiamo le risposte per calcolare il tuo risultato, e l’email per inviartelo. In forma aggregata e anonima, usiamo le risposte anche per capire quali corsi sono più utili.',
    'Comunicazioni future: ti invieremo consigli e novità solo se lo hai scelto con l’apposita casella. Puoi revocare il consenso in qualsiasi momento, rispondendo a una nostra email o scrivendo a info@bakemycakelugano.ch.',
    'Fornitori: i dati sono conservati nella banca dati di Bake My Cake e l’email viene inviata tramite un servizio di invio professionale.',
    'Conservazione: conserviamo i dati per il tempo necessario allo scopo e li cancelliamo su tua richiesta.',
    'I tuoi diritti: puoi chiedere l’accesso, la correzione o la cancellazione dei tuoi dati, e revocare il consenso, scrivendo a info@bakemycakelugano.ch.',
  ],
  close: 'Chiudi',
};
