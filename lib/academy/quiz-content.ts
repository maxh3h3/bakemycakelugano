// Bake My Cake Academy quiz: every text a participant reads and every scoring rule.
// Eight knowledge questions on photos of our own cakes (one right answer each, explained after
// the answer, two per area), then five questions about the person, taken from the first quiz:
// they qualify the lead (how often, how sure, what for, how serious) and shape the 30-day plan.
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

export interface PlanModule {
  title: string;
  objective: string;
  focus: string;
  exercises: string[];
  outcome: string;
}

export const LETTERS: Letter[] = ['A', 'B', 'C', 'D', 'E'];

export const LANDING = {
  brand: 'Bake My Cake Academy',
  headline: 'Quanto ne sai davvero di torte?',
  subtitle:
    '8 domande sulle torte che prepariamo ogni giorno nel nostro laboratorio. Dopo ogni risposta ti spieghiamo il perché: impari qualcosa anche quando sbagli.',
  benefits: [
    'Domande vere, sulle foto delle nostre torte.',
    'La spiegazione della pasticcera dopo ogni risposta.',
    'Il tuo punteggio e un piano di 30 giorni per migliorare.',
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
  { id: 'baking_frequency', kind: 'profile', intro: 'Ora qualche domanda su di te, per preparare il tuo piano.',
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

export const LEVEL_SENTENCE = [
  'Sei all’inizio, ed è normale: ogni spiegazione che hai letto è già un passo avanti.',
  'Hai una buona base: ti mancano alcuni “perché” che fanno la differenza tra una torta buona e una torta sicura.',
  'Hai un livello avanzato: conosci i meccanismi che stanno dietro le preparazioni.',
  'Il tuo livello è da esperta: conosci a fondo tecniche, cotture e strutture.',
];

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

export const USER_PROFILES: Record<ProfileKey, { label: string; name: string; description: string; why: string }> = {
  creativa: {
    label: 'Creative',
    name: 'La creativa',
    description: 'Stai muovendo i primi passi nel mondo della pasticceria, con curiosità e voglia di creare. È il momento migliore per costruire basi solide: con poche tecniche fatte bene puoi già preparare dolci belli e buoni, e acquisire sicurezza a ogni tentativo.',
    why: 'Il piano parte dalle fondamenta perché sono ciò che rende ogni torta più facile e più bella. Ogni settimana aggiunge un tassello, fino a una torta completa realizzata da te.',
  },
  famiglia: {
    label: 'Family baker',
    name: 'La pasticcera di famiglia',
    description: 'Per te la pasticceria è un gesto d’affetto: torte per compleanni, feste e momenti speciali con le persone che ami. Il tuo obiettivo non è vendere, ma vedere la gioia di chi assaggia, con dolci sempre più belli, buoni e preparati senza stress.',
    why: 'Abbiamo dato priorità a torte buone, stabili e belle da portare in tavola, perché il tuo obiettivo è preparare dolci speciali per le persone che ami. Niente consigli commerciali: solo ciò che serve per le tue occasioni.',
  },
  appassionata: {
    label: 'Passionate hobbyist',
    name: 'La pasticcera appassionata',
    description: 'La pasticceria è la tua passione e il tuo spazio creativo. Ti piace capire come funzionano le cose, provare tecniche nuove e vedere i tuoi progressi. Il prossimo passo è unire precisione e sperimentazione, per risultati di cui essere davvero orgogliosa.',
    why: 'Il piano punta sulla tecnica e sulla scoperta, perché per te la pasticceria è passione e crescita personale: ogni settimana impari qualcosa di nuovo e lo documenti.',
  },
  futura: {
    label: 'Aspiring professional',
    name: 'La futura professionista',
    description: 'Senti che la tua passione può diventare qualcosa di più: un guadagno extra o un vero lavoro. Per arrivarci servono tre cose: risultati sempre uguali, un portfolio che mostri il tuo stile e la consapevolezza di quanto vale il tuo lavoro.',
    why: 'Il piano unisce tecnica, costanza, portfolio e prezzi, perché per trasformare la passione in un’attività servono risultati ripetibili e un valore chiaro del tuo lavoro.',
  },
  imprenditrice: {
    label: 'Business owner',
    name: 'La pasticcera imprenditrice',
    description: 'Vuoi far crescere la tua attività di pasticceria. La sfida è crescere in modo sostenibile: qualità costante, prezzi che rispettano il tuo tempo, un’organizzazione che regge i periodi pieni e un posizionamento che ti distingue.',
    why: 'Il piano si concentra su qualità costante, margini, organizzazione e posizionamento, perché il passo successivo è lavorare meglio, non solo di più.',
  },
};

export const STRENGTHS: Record<AreaKey | 'fallback', string> = {
  basi: 'Impasti e basi: sai cosa fa crescere e cosa tiene morbida una torta.',
  cottura: 'Cottura e riposo: sai che una torta si fa anche con il tempo, non solo con il forno.',
  decorazione: 'Creme e decorazione: conosci il comportamento delle creme e la stuccatura.',
  evento: 'Torte da evento: sai come si costruisce una torta che regge e si decora in sicurezza.',
  fallback: 'La curiosità: hai scelto di metterti alla prova e ora sai da dove partire.',
};

export const OPPORTUNITIES: Record<AreaKey, string> = {
  basi: 'Capire gli impasti: come l’aria, i grassi e le temperature cambiano la base.',
  cottura: 'Gestire cottura e riposo, i due passaggi che decidono la consistenza.',
  decorazione: 'Conoscere le creme e la stuccatura, per decorazioni nette e stabili.',
  evento: 'Costruire torte a piani e decorarle in sicurezza, con figure e fiori.',
};

// The third next step and the practical exercise follow the weakest area.
export const AREA_ADVICE: Record<AreaKey, { advice: string; exercise: string }> = {
  basi: { advice: 'Parti dagli impasti: rifai la stessa base più volte, cambiando una sola cosa alla volta, finché sai spiegare perché riesce.', exercise: 'Prepara un pan di Spagna montando uova e zucchero 12 minuti pieni, pesando tutto con una bilancia, e annota quanto cresce in forno.' },
  cottura: { advice: 'Lavora su cottura e riposo: un termometro da forno e un quaderno con tempi e temperature valgono più di una ricetta nuova.', exercise: 'Prepara una cheesecake mescolando a bassa velocità, cuocila a forno basso e lasciala raffreddare nel forno spento: confronta la superficie con la tua ultima.' },
  decorazione: { advice: 'Allena la mano sulle creme: la stuccatura e il controllo della temperatura della crema sono la base di ogni decorazione.', exercise: 'Fai una prima stuccatura su una torta piccola, 30 minuti in frigo, poi lo strato finale: fotografa i bordi prima e dopo.' },
  evento: { advice: 'Studia le strutture: una torta da evento deve reggere, viaggiare ed essere sicura, prima ancora di essere bella.', exercise: 'Monta due torte piccole una sull’altra con quattro supporti tagliati alla stessa altezza e un disco di cartone, e verifica che il piano sotto resti dritto.' },
};

export const LEVEL_ADVICE = [
  'Inizia perfezionando tre preparazioni fondamentali: una base soffice, una crema stabile e una decorazione semplice.',
  'Ripeti le tue preparazioni preferite più volte, annotando quantità, temperature e risultati per migliorare la precisione.',
  'Concentrati sulla stabilità delle creme, sulla struttura delle torte e sulla qualità costante delle finiture.',
  'Sperimenta tecniche avanzate e sviluppa uno stile personale, documentando e standardizzando le tue preparazioni.',
];

export const GOALS: Record<string, { label: string; recommendation: string }> = {
  A: { label: 'Dolci speciali per le persone che ami', recommendation: 'Crea un piccolo repertorio di torte per compleanni, feste e occasioni speciali, adattandole ai gusti delle persone che ami.' },
  B: { label: 'Coltivare la tua passione', recommendation: 'Scegli una nuova tecnica da imparare ogni mese e fotografa i tuoi progressi per osservare la tua crescita.' },
  C: { label: 'Un guadagno extra con la tua passione', recommendation: 'Impara a calcolare il costo completo delle tue creazioni, includendo ingredienti, materiali, tempo e altri costi. Verifica i requisiti locali prima di iniziare a vendere.' },
  D: { label: 'Lavorare nel settore della pasticceria', recommendation: 'Costruisci un portfolio delle tue migliori creazioni e approfondisci le tecniche, l’organizzazione e le norme di sicurezza alimentare richieste nel settore.' },
  E: { label: 'Far crescere la tua attività', recommendation: 'Analizza la redditività dei tuoi prodotti, identifica le creazioni più richieste e migliora il tuo posizionamento.' },
};

// ---------- The 30-day plan ----------
// Week 1 by level, week 2 by the weakest area, weeks 3–4 by the profile.
// Levels 0–1 get the lighter pace (2 exercises a week), 2–3 the fuller one (3).
export const PACE = {
  light: { label: 'due sessioni da circa un’ora a settimana', time: 'Due sessioni da 45–60 minuti a settimana', exercises: 2 },
  full: { label: 'due o tre sessioni a settimana', time: 'Due o tre sessioni da circa un’ora e mezza a settimana', exercises: 3 },
};

export const AREA_WEEK2: Record<AreaKey, string> = { basi: 'A', cottura: 'C', decorazione: 'B', evento: 'S' };

export const PLAN_UI = {
  title: 'Il tuo piano di 30 giorni',
  weekLabel: (n: number) => `Settimana ${n}`,
  objective: 'Obiettivo',
  focus: 'Focus',
  exercises: 'Esercizi pratici',
  time: 'Tempo',
  outcome: 'Cosa otterrai',
  intro: (paceLabel: string, areaLabel: string) => `Il piano è pensato per ${paceLabel}. La seconda settimana lavora su ${areaLabel.toLowerCase()}, l’area in cui il test ti ha messa più alla prova.`,
  introPerfect: (paceLabel: string) => `Il piano è pensato per ${paceLabel}. Hai risposto bene a tutto: la seconda settimana rende le tue basi sempre uguali, ogni volta.`,
  outro: 'Se lo segui con costanza, in 30 giorni vedrai differenze concrete nelle tue torte.',
};

export const WEEK1: Record<"low" | "high", PlanModule> = {
  low: {
    title: 'Le basi che reggono tutto',
    objective: 'Ottenere una base soffice e una crema stabile che sai rifare.',
    focus: 'Pan di Spagna e crema pasticcera',
    exercises: [
      'Prepara un pan di Spagna seguendo la ricetta alla lettera e pesando tutti gli ingredienti, uova comprese, con una bilancia digitale.',
      'Prepara una crema pasticcera e annota il momento in cui si addensa: colore, consistenza e minuti sul fuoco.',
      'Rifai il pan di Spagna e confronta altezza e sofficità con il primo: scrivi cosa è cambiato.',
    ],
    outcome: 'Una base e una crema che sai rifare, e le prime annotazioni del tuo quaderno di pasticceria.',
  },
  high: {
    title: 'Precisione e metodo',
    objective: 'Trasformare le tue ricette migliori in schede precise e ripetibili.',
    focus: 'Standardizzazione delle ricette',
    exercises: [
      'Scegli la torta che prepari più spesso e scrivi una scheda completa: grammature, temperature, tempi e passaggi.',
      'Rifai la ricetta seguendo solo la scheda, senza andare a memoria, e segna ogni punto in cui hai dovuto improvvisare.',
      'Controlla con un termometro la temperatura reale del forno e delle creme e confrontala con quella che pensavi.',
    ],
    outcome: 'Una ricetta di riferimento documentata, che dà lo stesso risultato ogni volta.',
  },
};

export const WEEK2: Record<string, PlanModule> = {
  A: {
    title: 'Le basi, una alla volta',
    objective: 'Allargare il tuo repertorio con una seconda base e una seconda crema.',
    focus: 'Ricette e tecniche di base',
    exercises: [
      'Impara una seconda base, ad esempio una frolla o una génoise al cioccolato, e preparala due volte.',
      'Prova una seconda crema, come una ganache o una crema al burro, e verifica se regge due ore a temperatura ambiente.',
      'Annota per ogni preparazione gli errori che hai incontrato e come li hai corretti.',
    ],
    outcome: 'Due basi e due creme affidabili da combinare tra loro.',
  },
  B: {
    title: 'Mano ferma, finitura pulita',
    objective: 'Migliorare la pulizia e la precisione delle tue decorazioni.',
    focus: 'Stuccatura e decorazione',
    exercises: [
      'Esercitati a stendere uno strato liscio di crema con spatola e raschietto, su una torta finta o un disco di cartone, 15 minuti alla volta.',
      'Allenati con la sac à poche su carta forno: righe, rosette e bordini, finché sono tutti uguali.',
      'Decora la stessa torta semplice in tre modi diversi e fotografa i risultati con la stessa luce.',
    ],
    outcome: 'Una stuccatura più pulita e due decorazioni che sai ripetere con sicurezza.',
  },
  C: {
    title: 'Gusto e precisione',
    objective: 'Capire quali variabili cambiano davvero il risultato.',
    focus: 'Qualità, gusto e precisione',
    exercises: [
      'Prepara due volte la stessa ricetta cambiando una sola variabile, ad esempio la temperatura del forno o il tempo di montatura, e confronta i risultati.',
      'Fai un assaggio alla cieca delle due versioni e chiedi a chi assaggia di descrivere consistenza e dolcezza.',
      'Aggiorna la tua scheda ricetta con la versione migliore e il motivo per cui funziona.',
    ],
    outcome: 'Sai spiegare perché una torta riesce, non solo che riesce.',
  },
  S: {
    title: 'Torte che reggono',
    objective: 'Costruire una torta stabile, pronta da trasportare e da decorare.',
    focus: 'Strutture, figure e fiori',
    exercises: [
      'Prepara due torte piccole (anche da 15 cm) e montale una sull’altra con quattro supporti rigidi tagliati alla stessa altezza e un disco di cartone sotto il piano superiore.',
      'Modella una piccola figura in pasta di zucchero tre giorni prima e lasciala asciugare all’aria in una scatola: confrontala con una fatta il giorno stesso.',
      'Scegli tre fiori per una decorazione, verifica che siano adatti all’uso alimentare e non trattati, e prepara gli steli con nastro per fiori.',
    ],
    outcome: 'Una piccola torta a due piani stabile e una lista di controllo per le torte da evento.',
  },
};

export const WEEK3: Record<ProfileKey, PlanModule> = {
  creativa: {
    title: 'La tua prima torta farcita',
    objective: 'Mettere insieme base, crema e farcitura in una torta stabile.',
    focus: 'Assemblaggio semplice',
    exercises: [
      'Taglia una base in due o tre dischi uguali, aiutandoti con degli stuzzicadenti come guida.',
      'Farcisci con la crema della prima settimana e lascia riposare la torta in frigorifero almeno due ore prima di tagliarla.',
      'Annota cosa cambieresti: altezza degli strati, quantità di crema, tempi di riposo.',
    ],
    outcome: 'La tua prima torta farcita, stabile al taglio.',
  },
  famiglia: {
    title: 'La torta della festa',
    objective: 'Preparare una torta speciale pensata per una persona che ami.',
    focus: 'Torte per le occasioni',
    exercises: [
      'Scegli la prossima occasione in famiglia e chiedi alla persona festeggiata i suoi gusti preferiti.',
      'Organizza la preparazione su due giorni: basi e creme il giorno prima, montaggio e decorazione il giorno stesso.',
      'Se in famiglia serve, prova una variante con meno zucchero o senza lattosio e annota come cambia la ricetta.',
    ],
    outcome: 'Una torta personalizzata e un metodo per prepararla senza stress.',
  },
  appassionata: {
    title: 'Una tecnica nuova',
    objective: 'Uscire dalla zona di comfort con una tecnica che non hai mai provato.',
    focus: 'Tecnica',
    exercises: [
      'Scegli una tecnica nuova (temperaggio del cioccolato, glassa a specchio, mousse o decorazioni in pasta di zucchero) e studiala prima di provarla.',
      'Realizzala su piccola scala, ad esempio su monoporzioni, per sbagliare senza sprechi.',
      'Fotografa ogni tentativo e scrivi cosa è cambiato tra il primo e l’ultimo.',
    ],
    outcome: 'Una nuova tecnica nel tuo repertorio, documentata passo per passo.',
  },
  futura: {
    title: 'Pensare come una professionista',
    objective: 'Lavorare con la costanza e l’organizzazione di un laboratorio.',
    focus: 'Costanza e organizzazione',
    exercises: [
      'Prepara due volte la stessa torta nella settimana e verifica che peso, altezza e aspetto siano uguali.',
      'Scrivi un piano di produzione con orari: cosa preparare il giorno prima e cosa il giorno della consegna.',
      'Informati sui requisiti per vendere alimenti preparati in casa nel tuo paese: registrazione, igiene ed etichettatura.',
    ],
    outcome: 'Una torta che sai replicare uguale, e un quadro chiaro di cosa serve per vendere.',
  },
  imprenditrice: {
    title: 'Qualità e margini',
    objective: 'Capire quali prodotti ti rendono di più, a parità di tempo.',
    focus: 'Redditività e qualità della produzione',
    exercises: [
      'Elenca le tue cinque creazioni più vendute con prezzo, costo e tempo di lavoro di ciascuna.',
      'Calcola il guadagno orario reale di ognuna e individua quella che rende meno.',
      'Scrivi la scheda di produzione del prodotto più richiesto, così che il risultato non dipenda dalla giornata.',
    ],
    outcome: 'Una visione chiara di cosa conviene produrre e cosa ripensare.',
  },
};

export const WEEK4: Record<ProfileKey, PlanModule> = {
  creativa: {
    title: 'La tua torta completa',
    objective: 'Realizzare una torta completa, dalla base alla decorazione.',
    focus: 'Dalla base alla decorazione',
    exercises: [
      'Prepara una torta a due strati con la base e la crema che ormai conosci.',
      'Ricoprila con uno strato sottile di crema e aggiungi una decorazione semplice: frutta fresca, ciuffi con la sac à poche o una scritta.',
      'Fotografa la torta e confrontala con le prove della prima settimana.',
    ],
    outcome: 'Una torta completa fatta da te, e la sicurezza per la prossima.',
  },
  famiglia: {
    title: 'Il tuo repertorio di famiglia',
    objective: 'Avere tre torte affidabili per le occasioni dell’anno.',
    focus: 'Repertorio e organizzazione',
    exercises: [
      'Scegli tre torte (ad esempio una per i compleanni dei bambini, una elegante e una veloce) e scrivi per ognuna una scheda semplice.',
      'Prepara la torta che conosci meno e assaggiala in famiglia, chiedendo cosa cambierebbero.',
      'Segna le prossime occasioni dell’anno e scegli la torta per ciascuna.',
    ],
    outcome: 'Un repertorio pronto: sai sempre cosa preparare e come.',
  },
  appassionata: {
    title: 'Il tuo stile',
    objective: 'Combinare ciò che hai imparato in una creazione che ti rappresenti.',
    focus: 'Creatività e stile personale',
    exercises: [
      'Progetta su carta una torta che unisca la tecnica nuova e le tue preparazioni preferite.',
      'Realizzala e fotografala con cura, come se fosse per una rivista.',
      'Scegli la tecnica del prossimo mese e scrivi perché ti interessa.',
    ],
    outcome: 'Una creazione personale e un percorso che continua.',
  },
  futura: {
    title: 'Il tuo portfolio e il tuo prezzo',
    objective: 'Prepararti a ricevere le prime richieste con sicurezza.',
    focus: 'Portfolio, prezzi e primo riscontro',
    exercises: [
      'Raccogli le foto migliori in un portfolio di 6–8 creazioni, con una breve descrizione per ognuna.',
      'Definisci un listino di prova per due o tre torte, partendo dai costi reali e dal valore del tuo tempo.',
      'Proponi una torta a una persona fuori dalla tua cerchia stretta e chiedi un riscontro sincero su gusto, aspetto e prezzo.',
    ],
    outcome: 'Un portfolio, un prezzo calcolato e un primo riscontro esterno.',
  },
  imprenditrice: {
    title: 'Organizzazione e posizionamento',
    objective: 'Lavorare meno in emergenza e farti scegliere per il valore giusto.',
    focus: 'Organizzazione e posizionamento',
    exercises: [
      'Organizza la settimana di produzione in blocchi: basi, creme, montaggio e decorazione, consegne.',
      'Rivedi il prezzo del prodotto meno redditizio, oppure sostituiscilo con uno più conveniente.',
      'Scrivi in tre righe per chi sono le tue torte e perché sceglierti, e usale nei tuoi canali e nelle risposte ai clienti.',
    ],
    outcome: 'Una produzione più ordinata e un messaggio chiaro per i tuoi clienti.',
  },
};

// ---------- Screens ----------
export const EMAIL_UI = {
  title: 'Il tuo risultato è pronto!',
  text: 'Lascia la tua email: vedi subito il punteggio qui, e ti mandiamo il percorso completo da tenere.',
  listTitle: 'Riceverai gratuitamente:',
  list: [
    'Il tuo punteggio e il tuo livello.',
    'Le tue aree forti e quelle da allenare.',
    'Le domande da ripassare, con la spiegazione.',
    'Un piano di crescita di 30 giorni.',
  ],
  image: { src: '/images/academy/school-hands.jpg', alt: 'Cupcake al cioccolato decorati a mano nel laboratorio di Bake My Cake' },
  label: 'Il tuo indirizzo email',
  placeholder: 'nome@esempio.it',
  cta: 'Vedi il mio risultato',
  sending: 'Prepariamo il tuo percorso…',
  privacyBefore: 'Dichiaro di aver letto l’',
  privacyLink: 'informativa sulla privacy',
  privacyAfter: ' sul trattamento dei miei dati per il test e l’invio del mio percorso.',
  privacyRequired: 'Per ricevere il percorso conferma di aver letto l’informativa sulla privacy.',
  marketing: 'Desidero ricevere consigli, novità e informazioni sui corsi della Bake My Cake Academy.',
  invalid: 'Controlla l’indirizzo email: sembra incompleto.',
  failed: 'Qualcosa non ha funzionato. Riprova tra un momento.',
};

export const REPORT_UI = {
  emailSent: (email: string) => `Ti abbiamo inviato il percorso completo a ${email}. Se non lo trovi, guarda anche nello spam.`,
  emailNotSent: 'Non siamo riusciti a inviarti l’email adesso: il tuo percorso è qui sotto, completo. Ti scriveremo appena possibile.',
  scoreEyebrow: 'Il tuo punteggio',
  scoreOf: (n: number, total: number) => `${n} su ${total}`,
  profileEyebrow: 'Il tuo profilo',
  level: 'Il tuo livello',
  goal: 'Il tuo obiettivo',
  areas: 'Le tue aree',
  areaValue: (right: number, of: number) => `${right} su ${of}`,
  strengths: 'I tuoi punti di forza',
  opportunities: 'Cosa allenare',
  review: 'Le domande da ripassare',
  reviewNone: 'Nessun errore: hai risposto bene a tutte le domande. Complimenti!',
  yourAnswer: 'La tua risposta',
  rightAnswer: 'Risposta giusta',
  nextSteps: 'I tuoi prossimi passi',
  exercise: 'Esercizio pratico',
  why: 'Perché questi consigli',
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
    'Finalità: usiamo le risposte per calcolare il tuo risultato e preparare il tuo percorso, e l’email per inviartelo. In forma aggregata e anonima, usiamo le risposte anche per capire quali corsi sono più utili.',
    'Comunicazioni future: ti invieremo consigli e novità solo se lo hai scelto con l’apposita casella. Puoi revocare il consenso in qualsiasi momento, rispondendo a una nostra email o scrivendo a info@bakemycakelugano.ch.',
    'Fornitori: i dati sono conservati nella banca dati di Bake My Cake e l’email viene inviata tramite un servizio di invio professionale.',
    'Conservazione: conserviamo i dati per il tempo necessario allo scopo e li cancelliamo su tua richiesta.',
    'I tuoi diritti: puoi chiedere l’accesso, la correzione o la cancellazione dei tuoi dati, e revocare il consenso, scrivendo a info@bakemycakelugano.ch.',
  ],
  close: 'Chiudi',
};
