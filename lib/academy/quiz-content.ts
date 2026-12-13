// Bake My Cake Academy quiz: every text a participant reads and every scoring rule.
// Eight knowledge questions on photos of our own cakes (one right answer each, explained after
// the answer, two per area), then five questions about the person, taken from the first quiz:
// they qualify the lead (how often, how sure, what for, how serious). The result shows the score,
// the level and the wrong answers with their explanation; nothing else.
// Italian only for now: the Academy and its ads are in Italian.

export const QUIZ_VERSION = 'academy-q2-2026-12';
export const PRIVACY_NOTICE_VERSION = 'academy-privacy-draft-2026-12';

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
  headline: 'Quanto ne sai davvero di torte?',
  subtitle:
    '8 domande sulle torte che prepariamo ogni giorno nel nostro laboratorio. Dopo ogni risposta ti spieghiamo il perché: impari qualcosa anche quando sbagli.',
  benefits: [
    'Domande vere, sulle foto delle nostre torte.',
    'La spiegazione della pasticcera dopo ogni risposta.',
    'Il tuo punteggio, con le risposte da ripassare.',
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
  { id: 'k_sponge', kind: 'knowledge', area: 'basi', correct: 'B',
    image: '/images/academy/q01.jpg', imageAlt: 'Una fetta di torta alla vaniglia con strati di pan di Spagna e crema', caption: 'Torta alla vaniglia · pan di Spagna e crema Chantilly',
    title: 'Nel pan di Spagna classico non c’è lievito. Cosa lo fa crescere in forno?',
    answers: [
      'Il latte caldo aggiunto all’impasto.',
      'L’aria incorporata montando a lungo uova e zucchero.',
      'Il burro fuso, che in forno crea vapore.',
      'La farina setacciata due volte.',
    ],
    explain: 'Montando uova e zucchero per 10–15 minuti si formano milioni di bollicine d’aria: in forno si espandono e la base cresce. Per questo la farina si incorpora a mano, dal basso verso l’alto: se smonti l’impasto, perdi il tuo unico “lievito”.' },

  { id: 'k_carrot', kind: 'knowledge', area: 'basi', correct: 'C',
    image: '/images/academy/q02.jpg', imageAlt: 'Torta di carote con crema al formaggio e granella', caption: 'Torta di carote alla cannella',
    title: 'Nella nostra torta di carote c’è anche l’olio, non solo il burro. Perché?',
    answers: [
      'Perché costa meno.',
      'Perché cuoce più in fretta.',
      'Perché la torta resta morbida anche appena tolta dal frigo.',
      'Perché il burro coprirebbe il sapore della cannella.',
    ],
    explain: 'Il burro diventa duro sotto i 15–20 °C, l’olio resta liquido anche in frigo. Una torta farcita con crema al formaggio va conservata al fresco: con l’olio nell’impasto la base resta umida e soffice anche fredda.' },

  { id: 'k_medovik', kind: 'knowledge', area: 'cottura', correct: 'A',
    image: '/images/academy/q03.jpg', imageAlt: 'Torta Medovik ricoperta di briciole al miele e frutti di bosco', caption: 'Medovik, la torta di miele',
    title: 'Il Medovik ha strati sottili di pasta al miele, quasi croccanti appena cotti. Cosa li rende morbidi?',
    answers: [
      'Una notte di riposo in frigo, mentre assorbono la crema.',
      'Una bagna di sciroppo prima di servire.',
      'Una seconda cottura a forno basso.',
      'La cottura a bagnomaria.',
    ],
    explain: 'I dischi al miele escono dal forno asciutti, quasi come biscotti. Una volta montata la torta, la crema alla panna acida passa negli strati per 8–12 ore: è il riposo a creare quella consistenza morbida. Il Medovik del giorno dopo è sempre più buono.' },

  { id: 'k_cheesecake', kind: 'knowledge', area: 'cottura', correct: 'D',
    image: '/images/academy/q04.jpg', imageAlt: 'New York cheesecake liscia, decorata con frutti di bosco', caption: 'New York Cheesecake: superficie liscia, senza crepe',
    title: 'La tua cheesecake al forno esce con una grossa crepa in superficie. Qual è la causa più probabile?',
    answers: [
      'Hai usato poco zucchero.',
      'Hai usato un formaggio troppo grasso.',
      'La base di biscotto era troppo sottile.',
      'Hai montato troppa aria nell’impasto e il forno era troppo caldo.',
    ],
    explain: 'La cheesecake è una crema cotta, non una torta da far crescere: si mescola piano, senza montare. Con troppa aria si gonfia in forno, poi si abbassa e si crepa; il calore forte e gli sbalzi di temperatura fanno il resto. Forno basso e raffreddamento lento, nel forno spento con lo sportello socchiuso.' },

  { id: 'k_crumbcoat', kind: 'knowledge', area: 'decorazione', correct: 'B',
    image: '/images/academy/q05.jpg', imageAlt: 'Torta nuziale a tre piani semi-naked con fiori freschi', caption: 'Torta a tre piani in stile semi-naked',
    title: 'Su questa torta si vede un velo sottile di crema. Nelle torte lisce si stende prima della copertura finale, poi si mette in frigo. A cosa serve?',
    answers: [
      'A dare più sapore alla torta.',
      'A fissare le briciole, così la copertura finale resta pulita.',
      'A far aderire le decorazioni di cialda.',
      'A far sembrare la torta più alta.',
    ],
    explain: 'Si chiama crumb coat, o prima stuccatura. Il velo di crema intrappola le briciole e riempie i difetti; dopo 20–30 minuti in frigo è sodo, e lo strato finale si stende liscio, con bordi netti e senza puntini di pan di Spagna. Una torta semi-naked è proprio questo strato, lasciato a vista.' },

  { id: 'k_buttercream', kind: 'knowledge', area: 'decorazione', correct: 'C',
    image: '/images/academy/q06.jpg', imageAlt: 'Cupcake al cioccolato decorati con succulente in crema al burro', caption: 'Cupcake Succulenti · fiori in crema al burro',
    title: 'Stai facendo fiori in crema al burro come questi, ma i petali si afflosciano. Cosa fai?',
    answers: [
      'Aggiungi un cucchiaio di latte.',
      'Monti la crema più a lungo, a velocità alta.',
      'Metti crema e sac à poche 10–15 minuti in frigo.',
      'Aggiungi un po’ di farina per addensarla.',
    ],
    explain: 'La crema è troppo calda: anche il calore delle mani la scalda dentro la sac à poche. Un breve passaggio in frigo la rassoda e i petali tornano netti. Il latte la ammorbidisce ancora di più, e montarla a lungo la scalda.' },

  { id: 'k_tiers', kind: 'knowledge', area: 'evento', correct: 'B',
    image: '/images/academy/q08.jpg', imageAlt: 'Torta azzurra a due piani con mongolfiere e nuvole', caption: 'Sweet Sky Cake · due piani',
    title: 'In una torta a due piani, cosa impedisce al piano di sopra di sprofondare in quello di sotto?',
    answers: [
      'Una crema più dura tra i due piani.',
      'Dei supporti nel piano di sotto e un disco rigido sotto ogni piano.',
      'Un pan di Spagna più compatto in basso.',
      'Montare i piani solo all’ultimo minuto.',
    ],
    explain: 'Il pan di Spagna non regge il peso di un altro piano. Nel piano inferiore si inseriscono dei supporti (cannucce rigide o pilastrini) tagliati alla sua altezza esatta, e ogni piano poggia su un disco di cartone: il peso scende sui supporti, non sulla torta. Per le torte alte o da trasportare si aggiunge un’asta centrale.' },

  { id: 'k_fondant', kind: 'knowledge', area: 'evento', correct: 'A',
    image: '/images/academy/q09.jpg', imageAlt: 'Torta di compleanno con leone, elefante e tigre modellati in pasta di zucchero', caption: 'Torta Safari Friends · figure modellate a mano',
    title: 'Queste figure sono modellate a mano in pasta di zucchero. Qual è il loro peggior nemico?',
    answers: [
      'L’umidità.',
      'Il freddo.',
      'Il contatto con il cioccolato.',
      'Il tempo: dopo un giorno si sbriciolano.',
    ],
    explain: 'La pasta di zucchero è quasi solo zucchero, e lo zucchero attira l’acqua. Con l’umidità, o con la condensa quando esce dal frigo, diventa lucida e appiccicosa e le figure si deformano. Per questo si modellano qualche giorno prima, si lasciano asciugare all’aria in una scatola e si mettono sulla torta il più tardi possibile.' },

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
  right: 'Esatto!',
  wrong: 'Non proprio.',
  rightAnswer: 'La risposta giusta:',
  score: (n: number, of: number) => `${n} ${n === 1 ? 'risposta giusta' : 'risposte giuste'} su ${of}`,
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
  text: 'Lascia la tua email: vedi subito il punteggio qui, e ti mandiamo il risultato con tutte le spiegazioni da tenere.',
  listTitle: 'Riceverai gratuitamente:',
  list: [
    'Il tuo punteggio e il tuo livello.',
    'Il risultato per ogni area.',
    'Le domande da ripassare, con la spiegazione.',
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
  emailSent: (email: string) => `Ti abbiamo inviato il risultato a ${email}. Se non lo trovi, guarda anche nello spam.`,
  emailNotSent: 'Non siamo riusciti a inviarti l’email adesso: il tuo risultato è qui sotto, completo. Ti scriveremo appena possibile.',
  scoreEyebrow: 'Il tuo punteggio',
  scoreOf: (n: number, total: number) => `${n} su ${total}`,
  level: 'Il tuo livello',
  goal: 'Il tuo obiettivo',
  areas: 'Le tue aree',
  areaValue: (right: number, of: number) => `${right} su ${of}`,
  review: 'Le domande da ripassare',
  reviewNone: 'Nessun errore: hai risposto bene a tutte le domande. Complimenti!',
  yourAnswer: 'La tua risposta',
  rightAnswer: 'Risposta giusta',
  academyTitle: 'Bake My Cake Academy',
  academy: 'Stiamo preparando i corsi della Bake My Cake Academy nel nostro laboratorio di Massagno. Se hai scelto di ricevere le nostre novità, sarai tra le prime a saperlo.',
  notice: 'Il punteggio riguarda le 8 domande di conoscenza del test: è un’indicazione, non una valutazione certificata.',
  closing: ['Continua a coltivare la tua passione, un passo alla volta.', 'Un caro saluto,', 'Iryna e il team di Bake My Cake'],
  restart: 'Rifai il test',
};

export const EMAIL_SUBJECT = 'Il tuo risultato del test Bake My Cake Academy';

export const PRIVACY = {
  title: 'Informativa sulla privacy',
  // DRAFT, carried over from the first quiz: Bake My Cake must review and approve it.
  body: [
    'Titolare del trattamento: Bake My Cake Sagl, Via Selva 4, 6900 Massagno (Svizzera), info@bakemycakelugano.ch.',
    'Dati raccolti: le tue risposte al test, il tuo indirizzo email, le tue scelte sul consenso e la provenienza della visita (ad esempio il link di Instagram da cui arrivi). Non raccogliamo nome, telefono o altri dati non necessari.',
    'Finalità: usiamo le risposte per calcolare il tuo risultato, e l’email per inviartelo. In forma aggregata e anonima, usiamo le risposte anche per capire quali corsi sono più utili.',
    'Comunicazioni future: ti invieremo consigli e novità solo se lo hai scelto con l’apposita casella. Puoi revocare il consenso in qualsiasi momento, rispondendo a una nostra email o scrivendo a info@bakemycakelugano.ch.',
    'Fornitori: i dati sono conservati nella banca dati di Bake My Cake e l’email viene inviata tramite un servizio di invio professionale.',
    'Conservazione: conserviamo i dati per il tempo necessario allo scopo e li cancelliamo su tua richiesta.',
    'I tuoi diritti: puoi chiedere l’accesso, la correzione o la cancellazione dei tuoi dati, e revocare il consenso, scrivendo a info@bakemycakelugano.ch.',
  ],
  close: 'Chiudi',
};
