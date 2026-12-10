import { BUCKET_BY_FORM, classify, foodWordsIn, roleOf, type Dish, type Item } from '../../src/core/leftovers';
import { ARCHETYPES, acceptedForms } from '../../src/core/leftovers/archetypes';

/** Words that mean heat is involved. A step that names a raw-only item must contain none. */
export const HEAT_WORDS =
  /\b(fry|fries|fried|frying|bake|baked|baking|roast\w*|simmer\w*|boil\w*|heat\w*|hot|warm\w*|oven|skillet|pan|microwave\w*|toast\w*|broil\w*|cook\w*|melt\w*|reheat\w*|sear\w*|saute\w*|stir-fry\w*|grill\w*|bubbl\w*)\b/i;

/** British kitchen words the copy must not use. Typed labels are removed before this is checked. */
const BRITISH = /\b(courgettes?|aubergines?|coriander|spring onions?|kitchen paper|hob|frying pan|grill|tins?|mince|chilli|yoghurt|crisps|cling film|tray|colour|flavour|centre|litres?|grams?)\b/i;

const HOT_THROUGH = 'hot all the way through';
/** Words that mean a step is still heating something. */
const ACTIVE_HEAT = /\b(microwav\w*|simmer\w*|bak(e|ing)|fry|fried|frying|cook|roast\w*|stir-fry|toast\w*|broil\w*|melt\w*|reheat\w*|boil\w*)\b|\bheat (the|1|2)\b|\bwarm (the|in)\b/i;

/** A step that heats oil or butter... */
const FAT_HEATED = /\b(heat|melt)\s+[\d/]+\s+(tablespoons?|inch)\s+of\s+(oil|butter)\b/i;
/** ...must put something into it in the same step. */
const PUTS_IN = /\b(add|fry|cook|drop|pour|stir|toss)\b/i;

const CELSIUS_FOR: Record<string, number> = { '350': 180, '375': 190, '400': 200, '425': 220, '450': 230 };

/** Buckets a sweet dish must never take. */
const SAVORY_BUCKETS = new Set(['protein', 'veg', 'sauce', 'stock', 'herb']);

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const phraseRe = (phrase: string) => new RegExp(`(^|[^a-z0-9])${escape(phrase)}(?=[^a-z0-9]|$)`, 'gi');

/** True when the phrase appears in the text as whole words, case ignored. */
export function hasPhrase(text: string, phrase: string): boolean {
  return phraseRe(phrase).test(text);
}

/** Remove every given phrase from the text, longest first. */
export function strip(text: string, phrases: readonly string[]): string {
  return [...phrases]
    .filter((phrase) => phrase.length > 0)
    .sort((a, b) => b.length - a.length)
    .reduce((rest, phrase) => rest.replace(phraseRe(phrase), '$1 '), text);
}

export const isUsable = (item: Item) => item.bucket !== 'dish' && item.bucket !== 'other';

/** Problems with the copy of any string the model returns. */
export function copyProblems(text: string, typed: readonly string[]): string[] {
  const problems: string[] = [];
  if (/[—–]/.test(text)) problems.push(`dash in "${text}"`);
  const rest = text.replace(/(\d{3})°F \((\d{2,3})°C\)/g, (_, f: string, c: string) => {
    if (CELSIUS_FOR[f] !== Number(c)) problems.push(`${f}°F is not ${c}°C in "${text}"`);
    return '';
  });
  if (rest.includes('°') || /\bdegrees?\b/i.test(rest) || /\b\d{3} ?[FC]\b/.test(rest)) {
    problems.push(`temperature not written as °F (°C) in "${text}"`);
  }
  if (/underdone|undercook|al dente|\bpink\b|\brare\b/i.test(text)) problems.push(`underdone in "${text}"`);
  const british = BRITISH.exec(strip(text, typed));
  if (british) problems.push(`British "${british[0]}" in "${text}"`);
  return problems;
}

/**
 * Every rule a dealt dish must keep, as a list of problems (empty when it keeps them all).
 * `labels` is the whole fridge the dish was dealt from.
 */
export function dishProblems(dish: Dish, labels: readonly string[]): string[] {
  const problems: string[] = [];
  const say = (message: string) => problems.push(`${dish.id} from [${labels.join(', ')}]: ${message}`);
  const archetype = ARCHETYPES.find((a) => a.id === dish.id);
  if (!archetype) {
    say('no such archetype');
    return problems;
  }

  const fridge = labels.map(classify);
  const used = dish.uses.map(classify);
  const usedDisplays = used.map((item) => item.display);
  const typed = fridge.map((item) => item.display);

  for (const use of dish.uses) if (!labels.includes(use)) say(`uses "${use}", which was not typed`);
  if (new Set(dish.uses).size !== dish.uses.length) say('claims a leftover twice');
  if (fridge.filter(isUsable).length >= 2 && dish.uses.length < 2) say('claims fewer than two leftovers');

  // the compatibility table and the sweet/savory split
  const accepts = acceptedForms(archetype);
  for (const item of used) {
    const role = roleOf(item);
    if (!accepts.includes(role)) say(`"${item.label}" (${role}) is not in its table`);
    const bucket = BUCKET_BY_FORM[role];
    if (archetype.taste === 'savory' && bucket === 'sweet') say(`savory dish uses sweet "${item.label}"`);
    if (archetype.taste === 'sweet' && SAVORY_BUCKETS.has(bucket)) say(`sweet dish uses savory "${item.label}"`);
  }

  // honest claims: a step names only what the dish claims or its basics
  for (const step of dish.steps) {
    const rest = strip(step, [...usedDisplays, ...dish.basics]);
    const foods = foodWordsIn(rest);
    if (foods.length > 0) say(`step names ${foods.join(', ')} without claiming it: "${step}"`);
    for (const item of fridge) {
      if (!dish.uses.includes(item.label) && hasPhrase(rest, item.display)) say(`step names unclaimed "${item.display}": "${step}"`);
    }
  }
  for (const item of used) {
    if (!dish.steps.some((step) => hasPhrase(step, item.display))) say(`claims "${item.label}" but no step uses it`);
  }

  // raw-only items are never cooked
  for (const item of used.filter((i) => roleOf(i) === 'raw')) {
    for (const step of dish.steps) {
      if (hasPhrase(step, item.display) && HEAT_WORDS.test(strip(step, usedDisplays))) say(`cooks raw "${item.display}": "${step}"`);
    }
  }

  // reheated food ends up hot all the way through, said once, on the step that finishes the heating
  const hotSteps = dish.steps.flatMap((step, i) => (step.includes(HOT_THROUGH) ? [i] : []));
  const hotCount = dish.steps.reduce((n, step) => n + step.split(HOT_THROUGH).length - 1, 0);
  const wantsHot = archetype.served === 'hot' && !archetype.fromRaw;
  if (wantsHot && hotCount !== 1) say(`says "${HOT_THROUGH}" ${hotCount} times, not once`);
  if (!wantsHot && hotCount !== 0) say(`says "${HOT_THROUGH}" on a dish that is not reheated`);
  const last = hotSteps[hotSteps.length - 1];
  if (last !== undefined) {
    for (const step of dish.steps.slice(last + 1)) {
      if (ACTIVE_HEAT.test(strip(step, usedDisplays))) say(`heats again after "${HOT_THROUGH}": "${step}"`);
    }
  }

  // a pot never simmers plain liquid: a step that boils or simmers names a leftover that is not the liquid
  const solids = used.filter((item) => item.bucket !== 'stock' && item.bucket !== 'sauce').map((item) => item.display);
  for (const step of dish.steps) {
    if (/\b(simmer|boil)/i.test(step) && !solids.some((display) => hasPhrase(step, display))) say(`simmers plain liquid: "${step}"`);
  }

  // name things plainly
  for (const step of dish.steps) {
    const vague = /\bthe (beaten )?mixture\b|\bthe pieces\b/i.exec(step);
    if (vague) say(`"${vague[0]}" instead of naming it: "${step}"`);
  }

  // no empty steps: fat that is heated gets something put in it, and every basic is used
  for (const step of dish.steps) {
    const heats = FAT_HEATED.exec(step);
    if (heats && !PUTS_IN.test(step.slice(heats.index + heats[0].length))) say(`heats fat with nothing in it: "${step}"`);
  }
  for (const basic of dish.basics) {
    if (!dish.steps.some((step) => hasPhrase(step, basic))) say(`lists "${basic}" but no step uses it`);
  }

  // copy
  if (dish.name.trim() === '') say('no name');
  if (dish.steps.length < 2) say('fewer than two steps');
  for (const step of dish.steps) {
    if (!/^[A-Z0-9]/.test(step) || !step.endsWith('.')) say(`step is not a sentence: "${step}"`);
  }
  for (const text of [dish.name, dish.blurb, ...dish.steps, ...dish.basics]) {
    for (const problem of copyProblems(text, typed)) say(problem);
  }
  return problems;
}
