// The Academy quiz result: a pure, deterministic function of the answers.
// The page uses it to show the result; the API route rebuilds it from the raw answers
// before storing or emailing, so a tampered score from the browser is never trusted.
import {
  QUESTIONS, KNOWLEDGE, AREAS, AREA_ORDER, LETTERS, LEVELS, LABELS, LEAD_RULES, USER_PROFILES, GOALS, REPORT_UI,
  type KnowledgeQuestion, type ProfileKey, type Question,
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

// What the person sees: score, level, their goal, the score per area and the questions to review
// with the explanation. Nothing generated beyond that. The profile and lead rating are stored only.
export function buildReport(answers: Answers) {
  if (!isComplete(answers)) throw new Error('Incomplete answers');
  const correct = countRight(answers);
  const total = KNOWLEDGE.length;
  const level = levelIndex(correct);
  const goal = answers.primary_goal;
  const profileKey = userProfile(goal, level, answers.baking_frequency);

  const areas = AREA_ORDER.map((key) => {
    const qs = KNOWLEDGE.filter((q) => q.area === key);
    const right = qs.filter((q) => isRight(q, answers)).length;
    return { key, label: AREAS[key].label, right, of: qs.length, value: REPORT_UI.areaValue(right, qs.length) };
  });
  // Weakest = lowest share right; a tie goes to the earlier area (the basics first). Stored only.
  const weakest = [...areas].sort((a, b) => a.right / a.of - b.right / b.of)[0];

  // Every question with the right answer: sent by email only, never shown on the page.
  const review = KNOWLEDGE.map((q) => ({
    id: q.id, title: q.title, image: q.image, ok: isRight(q, answers), yours: answerText(q, answers[q.id]), right: answerText(q, q.correct), explain: q.explain,
  }));

  return {
    score: { correct, total },
    level: { index: level, label: LEVELS[level].label, of: LEVELS.map((l) => l.label) },
    goal: GOALS[goal],
    areas,
    review,
    // Stored only, never shown.
    record: {
      score: correct,
      level: LEVELS[level].key,
      profile: USER_PROFILES[profileKey],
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
