// The Academy quiz report: a pure, deterministic function of the answers.
// The page uses it to show the result; the API route rebuilds it from the raw answers
// before storing or emailing, so a tampered score from the browser is never trusted.
import {
  QUESTIONS, KNOWLEDGE, AREAS, AREA_ORDER, LETTERS, LEVELS, LEVEL_SENTENCE, LABELS, LEAD_RULES,
  USER_PROFILES, STRENGTHS, OPPORTUNITIES, AREA_ADVICE, LEVEL_ADVICE, GOALS, PACE, AREA_WEEK2,
  PLAN_UI, WEEK1, WEEK2, WEEK3, WEEK4, REPORT_UI,
  type AreaKey, type KnowledgeQuestion, type PlanModule, type ProfileKey, type Question,
} from './quiz-content';

export type Answers = Record<string, string>;

export function isAnswered(q: Question, value: string | undefined): boolean {
  return !!value && LETTERS.indexOf(value as never) >= 0 && LETTERS.indexOf(value as never) < q.answers.length;
}

export function isComplete(answers: Answers | null | undefined): answers is Answers {
  return !!answers && QUESTIONS.every((q) => isAnswered(q, answers[q.id]));
}

const answerText = (q: Question, letter: string) => q.answers[LETTERS.indexOf(letter as never)] ?? '';

export function isRight(q: KnowledgeQuestion, answers: Answers) {
  return answers[q.id] === q.correct;
}

export function countRight(answers: Answers) {
  return KNOWLEDGE.filter((q) => isRight(q, answers)).length;
}

export function levelIndex(correct: number) {
  return LEVELS.findIndex((l) => correct <= l.maxCorrect);
}

// 1. a business to grow → imprenditrice; 2. extra income or a career → futura;
// 3. otherwise a beginner (by score, or "just starting") → creativa;
// 4. otherwise family → famiglia, passion → appassionata.
export function userProfile(goal: string, level: number, frequency: string): ProfileKey {
  if (goal === 'E') return 'imprenditrice';
  if (goal === 'C' || goal === 'D') return 'futura';
  if (level === 0 || frequency === 'A') return 'creativa';
  return goal === 'A' ? 'famiglia' : 'appassionata';
}

// See LEAD_RULES: what the person says they want, not how many answers they got right.
export function leadQualification(answers: Answers): 'High' | 'Medium' | 'Low' {
  const { primary_goal: goal, learning_intent: intent, baking_frequency: frequency } = answers;
  const commercial = LEAD_RULES.commercialGoals.includes(goal);
  if (intent === LEAD_RULES.structuredCourse || (intent === LEAD_RULES.serious && commercial)) return 'High';
  if (intent === LEAD_RULES.serious || commercial || LEAD_RULES.weeklyBaker.includes(frequency)) return 'Medium';
  return 'Low';
}

function week(n: number, module: PlanModule, exercises: number, time: string) {
  return { number: n, label: PLAN_UI.weekLabel(n), title: module.title, objective: module.objective, focus: module.focus, exercises: module.exercises.slice(0, exercises), time, outcome: module.outcome };
}

export function buildReport(answers: Answers) {
  if (!isComplete(answers)) throw new Error('Incomplete answers');
  const correct = countRight(answers);
  const total = KNOWLEDGE.length;
  const level = levelIndex(correct);
  const goal = answers.primary_goal;
  const profileKey = userProfile(goal, level, answers.baking_frequency);
  const profile = USER_PROFILES[profileKey];

  const areas = AREA_ORDER.map((key) => {
    const qs = KNOWLEDGE.filter((q) => q.area === key);
    const right = qs.filter((q) => isRight(q, answers)).length;
    return { key, label: AREAS[key].label, right, of: qs.length, value: REPORT_UI.areaValue(right, qs.length) };
  });
  // Weakest = lowest share right; a tie goes to the earlier area (the basics first).
  const weakest = [...areas].sort((a, b) => a.right / a.of - b.right / b.of)[0];
  // A strength = more than half right in the area (with two questions an area: both right).
  const full = areas.filter((a) => a.right / a.of > 0.5);
  const missed = areas.filter((a) => a.right < a.of).sort((a, b) => a.right / a.of - b.right / b.of);

  const review = KNOWLEDGE.filter((q) => !isRight(q, answers)).map((q) => ({
    id: q.id, title: q.title, image: q.image, yours: answerText(q, answers[q.id]), right: answerText(q, q.correct), explain: q.explain,
  }));

  const pace = level <= 1 ? PACE.light : PACE.full;
  const perfect = missed.length === 0;
  const lowStart = level <= 1 || (!perfect && weakest.key === 'basi');
  const advice = AREA_ADVICE[weakest.key as AreaKey];

  return {
    score: { correct, total },
    level: { index: level, label: LEVELS[level].label, of: LEVELS.map((l) => l.label) },
    profileKey,
    profile: { name: profile.name, description: `${profile.description} ${LEVEL_SENTENCE[level]}` },
    goal: GOALS[goal].label,
    areas,
    strengths: full.length ? full.map((a) => STRENGTHS[a.key]).slice(0, 3) : [STRENGTHS.fallback],
    opportunities: missed.map((a) => OPPORTUNITIES[a.key]).slice(0, 3),
    review,
    nextSteps: [LEVEL_ADVICE[level], GOALS[goal].recommendation, advice.advice],
    exercise: advice.exercise,
    why: profile.why,
    plan: {
      title: PLAN_UI.title,
      intro: perfect ? PLAN_UI.introPerfect(pace.label) : PLAN_UI.intro(pace.label, weakest.label),
      outro: PLAN_UI.outro,
      weeks: [
        week(1, lowStart ? WEEK1.low : WEEK1.high, pace.exercises, pace.time),
        week(2, WEEK2[AREA_WEEK2[weakest.key as AreaKey]], pace.exercises, pace.time),
        week(3, WEEK3[profileKey], pace.exercises, pace.time),
        week(4, WEEK4[profileKey], pace.exercises, pace.time),
      ],
    },
    // Stored only, never shown.
    record: {
      score: correct,
      level: LEVELS[level].key,
      profile: profile.label,
      goal: LABELS.primary_goal[goal],
      country: LABELS.country[answers.country],
      weakest_area: weakest.key,
      lead_qualification: leadQualification(answers),
      // Not columns of their own: the raw answers are stored too. Labels for the owner's ping.
      baking_frequency: LABELS.baking_frequency[answers.baking_frequency],
      result_consistency: LABELS.result_consistency[answers.result_consistency],
      learning_intent: LABELS.learning_intent[answers.learning_intent],
    },
  };
}

export type QuizReport = ReturnType<typeof buildReport>;
