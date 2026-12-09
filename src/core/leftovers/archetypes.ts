/**
 * The dishes Leftover Roulette can make. Pure.
 *
 * An archetype is a dish shape with slots. Each slot takes only the forms
 * that belong in that dish, so gravy never meets cake and salad leaves never
 * meet a pan. The builder fills the slots from the fridge in typed order, then
 * the archetype writes the name and steps from what it got, using the typed
 * words. The full compatibility table is in docs/LEFTOVERS.md.
 *
 * Rules every archetype keeps (the sweep in tests/leftoverSweep.test.ts checks them):
 * - leftovers are already cooked; anything reheated ends up hot all the way through;
 * - a step names only what the dish claims or lists in its basics;
 * - raw-only items appear only in steps with no heat;
 * - American English, temperatures as °F (°C), no em dashes.
 */
import { listOf, named, temp, the, titleCase } from './text';
import type { Item } from './types';
import type { Form } from './vocabulary';

export interface Slot {
  readonly name: string;
  readonly accepts: readonly Form[];
  /** How many items the slot takes. Default 1. */
  readonly max?: number;
  /** No dish can be built without this slot. */
  readonly required?: true;
  /** Finished dishes that act as this form are not taken ("stuffing" is no sandwich bread). */
  readonly ingredientOnly?: true;
  /** Typed words that rule an item out of this slot ("mashed" potatoes cannot be chopped). */
  readonly rejects?: RegExp;
}

export interface Picks {
  /** Items in these slots, in slot order. */
  of(...slots: string[]): Item[];
  one(slot: string): Item | undefined;
  /** An item from a required slot. */
  need(slot: string): Item;
}

export interface Written {
  readonly name: string;
  readonly basics: readonly string[];
  /** Falsy entries are left out, so a step can be written as `item && '...'`. */
  readonly steps: readonly (string | false | undefined | null)[];
}

export interface Archetype {
  readonly id: string;
  /**
   * Near-identical archetypes share a family, and a deal holds at most one dish
   * from each (yogurt bowls and trifle are the same three leftovers in a bowl).
   */
  readonly family?: string;
  readonly taste: 'savory' | 'sweet';
  /** Hot dishes reheat leftovers, so a step must say they end up hot all the way through. */
  readonly served: 'hot' | 'cold';
  readonly minutes: number;
  readonly blurb: string;
  readonly slots: readonly Slot[];
  /** At least one of these slots must be filled. */
  readonly needsOneOf?: readonly string[];
  write(picks: Picks): Written;
}

const MEATS: readonly Form[] = ['chicken', 'turkey', 'beef', 'pork', 'ham', 'lamb', 'bacon', 'sausage'];
const PROTEINS: readonly Form[] = [...MEATS, 'fish', 'seafood', 'tofu', 'beans'];

function slot(name: string, accepts: readonly Form[], options: Omit<Slot, 'name' | 'accepts'> = {}): Slot {
  return { name, accepts, ...options };
}

const sentence = (...parts: (string | false | undefined)[]) => parts.filter(Boolean).join('');
/** Clauses joined as "a and b" or "a, b, and c", ending in a full stop. */
const clauses = (...parts: (string | false | undefined)[]) => `${listOf(parts.filter((part): part is string => Boolean(part)))}.`;
/** A basic is listed only when a step uses it. */
const basicsFor = (...entries: (string | false | undefined)[]) => entries.filter((entry): entry is string => Boolean(entry));
const finish = (items: readonly Item[]) => items.length > 0 && `Finish with ${the(items)}.`;
const splash = (sauce: Item | undefined) =>
  `Splash in ${sauce ? the([sauce]) : 'a little soy sauce'}, toss, and taste for salt.`;
const soyBasics = (sauce: Item | undefined, basics: readonly string[]) => (sauce ? basics : [...basics, 'soy sauce']);
const isBread = (item: Item) => (item.actsAs ?? item.form) === 'bread';

export const ARCHETYPES: readonly Archetype[] = [
  {
    id: 'fried-rice',
    family: 'wok',
    taste: 'savory',
    served: 'hot',
    minutes: 15,
    blurb: 'Cold rice, a very hot pan, and the patience not to stir for three minutes.',
    slots: [
      slot('base', ['rice'], { required: true }),
      slot('aromatic', ['aromatic'], { max: 2 }),
      slot('protein', PROTEINS, { max: 2 }),
      slot('veg', ['veg', 'greens'], { max: 2 }),
      slot('egg', ['egg']),
      slot('sauce', ['stir-fry-sauce']),
      slot('finish', ['herb', 'citrus'], { max: 2 }),
    ],
    write(p) {
      const heroes = p.of('protein', 'veg');
      const sauce = p.one('sauce');
      const aromatic = p.of('aromatic');
      const egg = p.one('egg');
      return {
        name: named('Fried Rice', heroes.length > 0 ? heroes : p.of('egg', 'finish')),
        basics: soyBasics(sauce, ['oil', 'salt']),
        steps: [
          sentence(
            'Heat 1 tablespoon of oil in a large skillet over high heat.',
            aromatic.length > 0 && ` Add ${the(aromatic)} and stir for 30 seconds, then add`,
            aromatic.length === 0 && ' Add',
            ` ${the([p.need('base')])}, press it flat, and leave it alone for 3 minutes so the bottom turns crisp.`,
          ),
          heroes.length > 0
            ? `Add ${the(heroes)} and stir-fry for 4 to 5 minutes, until everything is hot all the way through.`
            : 'Stir-fry for 3 minutes more, until hot all the way through.',
          egg && `Push everything to one side, crack ${the([egg])} into the space, and scramble until fully set, then stir it all together.`,
          splash(sauce),
          finish(p.of('finish')),
        ],
      };
    },
  },
  {
    id: 'stir-fry',
    family: 'wok',
    taste: 'savory',
    served: 'hot',
    minutes: 15,
    blurb: 'A hot pan, fast hands, and no more than four things in it at once.',
    slots: [
      slot('veg', ['veg', 'greens'], { required: true, max: 3 }),
      slot('aromatic', ['aromatic'], { max: 2 }),
      slot('protein', PROTEINS, { max: 2 }),
      slot('sauce', ['stir-fry-sauce']),
      slot('finish', ['herb', 'citrus'], { max: 2 }),
    ],
    write(p) {
      const protein = p.of('protein');
      const sauce = p.one('sauce');
      const aromatic = p.of('aromatic');
      return {
        name: named('Stir-Fry', [...protein, ...p.of('veg')]),
        basics: soyBasics(sauce, ['oil', 'salt']),
        steps: [
          sentence(
            'Heat 1 tablespoon of oil in a large skillet or wok over high heat.',
            aromatic.length > 0 && ` Add ${the(aromatic)} and stir for 30 seconds, then add`,
            aromatic.length === 0 && ' Add',
            ` ${the(p.of('veg'))} and stir-fry for 3 to 4 minutes, until just tender.`,
          ),
          protein.length > 0
            ? `Add ${the(protein)} and stir-fry for 3 minutes more, until everything is hot all the way through.`
            : 'Keep stir-frying for 2 minutes, until everything is hot all the way through.',
          splash(sauce),
          finish(p.of('finish')),
        ],
      };
    },
  },
  {
    id: 'noodles',
    family: 'wok',
    taste: 'savory',
    served: 'hot',
    minutes: 15,
    blurb: 'Loosen them under hot water, then fry them hard so they pick up some color.',
    slots: [
      slot('base', ['noodles'], { required: true }),
      slot('aromatic', ['aromatic'], { max: 2 }),
      slot('protein', PROTEINS, { max: 2 }),
      slot('veg', ['veg', 'greens'], { max: 2 }),
      slot('egg', ['egg']),
      slot('sauce', ['stir-fry-sauce']),
      slot('finish', ['herb', 'citrus'], { max: 2 }),
    ],
    write(p) {
      const base = p.need('base');
      const heroes = p.of('protein', 'veg');
      const sauce = p.one('sauce');
      const aromatic = p.of('aromatic');
      const egg = p.one('egg');
      return {
        name: named('Stir-Fried Noodles', heroes.length > 0 ? heroes : p.of('egg', 'finish')),
        basics: soyBasics(sauce, ['oil', 'salt']),
        steps: [
          `Rinse ${the([base])} under hot water to loosen them, then drain well.`,
          sentence(
            'Heat 1 tablespoon of oil in a large skillet over high heat.',
            aromatic.length > 0 && ` Add ${the(aromatic)} and stir for 30 seconds.`,
            heroes.length > 0 && ` Add ${the(heroes)} and stir-fry for 3 minutes.`,
          ),
          `Add ${the([base])} and stir-fry for 3 to 4 minutes, letting them catch a little, until everything is hot all the way through.`,
          egg && `Push everything to one side, crack ${the([egg])} into the space, and scramble until fully set, then stir it all together.`,
          splash(sauce),
          finish(p.of('finish')),
        ],
      };
    },
  },
  {
    id: 'hash',
    family: 'potato-skillet',
    taste: 'savory',
    served: 'hot',
    minutes: 20,
    blurb: 'A hash is leftovers in a pan, pressed flat until the edges go crisp.',
    slots: [
      slot('base', ['potato'], { required: true }),
      slot('protein', [...MEATS, 'fish', 'beans'], { max: 2 }),
      slot('veg', ['veg', 'greens'], { max: 2 }),
      slot('egg', ['egg']),
      slot('side', ['condiment', 'dip']),
      slot('finish', ['herb']),
    ],
    write(p) {
      const base = p.need('base');
      const others = p.of('protein', 'veg');
      const egg = p.one('egg');
      const side = p.of('side');
      const herbs = p.of('finish');
      return {
        name: named('Hash', others.length > 0 ? others : [base]),
        basics: ['oil', 'salt', 'pepper'],
        steps: [
          `Heat 2 tablespoons of oil in a large skillet over medium-high heat. Add ${the([base])}, breaking up any big pieces, press flat, and cook for 5 minutes without stirring, until crisp and brown underneath.`,
          others.length > 0
            ? `Stir in ${the(others)} and cook for 5 minutes more, turning now and then, until everything is hot all the way through.`
            : 'Turn and cook for 5 minutes more, until hot all the way through.',
          egg && `Make 4 small wells, crack ${the([egg])} into them, cover, and cook for 4 to 5 minutes, until the whites are fully set.`,
          clauses(
            'Season with salt and pepper',
            herbs.length > 0 && `scatter ${the(herbs)} over the top`,
            side.length > 0 && `serve with ${the(side)}`,
          ),
        ],
      };
    },
  },
  {
    id: 'soup',
    taste: 'savory',
    served: 'hot',
    minutes: 30,
    blurb: 'Almost anything becomes dinner after twenty minutes in a pot of broth.',
    slots: [
      slot('stock', ['stock']),
      slot('aromatic', ['aromatic'], { max: 2 }),
      slot('veg', ['veg'], { max: 3 }),
      slot('tomato', ['tomato-sauce']),
      slot('protein', PROTEINS, { max: 2 }),
      slot('greens', ['greens']),
      slot('starch', ['noodles', 'pasta', 'rice', 'potato', 'grain'], { ingredientOnly: true }),
      slot('cream', ['cream']),
      slot('top', ['cheese']),
      slot('finish', ['herb', 'citrus'], { max: 2 }),
    ],
    needsOneOf: ['veg', 'protein', 'greens'],
    write(p) {
      const stock = p.one('stock');
      const tomato = p.one('tomato');
      const softened = p.of('aromatic', 'veg');
      const added = p.of('protein', 'starch', 'greens');
      const cream = p.one('cream');
      const topping = p.of('top', 'finish');
      return {
        name: named('Soup', p.of('protein', 'veg', 'greens', 'starch')),
        basics: basicsFor(softened.length > 0 && 'oil', 'salt', 'pepper', !stock && 'broth or water'),
        steps: [
          softened.length > 0 &&
            `Heat 1 tablespoon of oil in a large pot over medium heat. Add ${the(softened)} and cook for 5 minutes, stirring, until softened.`,
          sentence(
            softened.length > 0 ? 'Pour in ' : 'Pour ',
            stock ? `${the([stock])}${softened.length > 0 ? '' : ' into a large pot'}, adding water to make about 4 cups` : `4 cups of broth or water${softened.length > 0 ? '' : ' into a large pot'}`,
            tomato && ` and ${the([tomato])}`,
            ', bring to a boil, then lower the heat and simmer for 10 minutes',
            added.length === 0 && ', until everything is tender and hot all the way through',
            '.',
          ),
          added.length > 0 && `Add ${the(added)} and simmer for 5 minutes, until everything is hot all the way through.`,
          cream && `Take the pot off the heat and stir in ${the([cream])}.`,
          sentence('Season with salt and pepper and ladle into bowls', topping.length > 0 && `, finishing each one with ${the(topping)}`, '.'),
        ],
      };
    },
  },
  {
    id: 'curry',
    taste: 'savory',
    served: 'hot',
    minutes: 25,
    blurb: 'Spices first, then anything that needs using up, then a gentle simmer.',
    slots: [
      slot('sauce', ['curry-sauce'], { required: true }),
      slot('aromatic', ['aromatic'], { max: 2 }),
      slot('veg', ['veg'], { max: 2 }),
      slot('protein', ['chicken', 'turkey', 'lamb', 'beef', 'pork', 'beans', 'tofu', 'seafood', 'boiled-egg'], { max: 2 }),
      slot('potato', ['potato'], { ingredientOnly: true }),
      slot('greens', ['greens']),
      slot('base', ['rice', 'grain']),
      slot('bread', ['flatbread']),
      slot('top', ['yogurt', 'cream']),
      slot('finish', ['herb', 'citrus'], { max: 2 }),
    ],
    needsOneOf: ['veg', 'protein', 'potato', 'greens'],
    write(p) {
      const softened = p.of('aromatic', 'veg');
      const greens = p.of('greens');
      const base = p.one('base');
      const bread = p.one('bread');
      const topping = p.of('top', 'finish');
      return {
        name: named('Curry', p.of('protein', 'veg', 'greens', 'potato')),
        basics: basicsFor(softened.length > 0 && 'oil', 'salt'),
        steps: [
          softened.length > 0 &&
            `Heat 1 tablespoon of oil in a large pot over medium heat. Add ${the(softened)} and cook for 5 minutes, until softened.`,
          sentence(
            softened.length > 0 ? 'Add ' : 'Put ',
            the(p.of('sauce', 'protein', 'potato')),
            softened.length > 0 ? '' : ' in a large pot',
            ' and bring to a gentle simmer. Cook for 10 minutes, stirring now and then, until everything is hot all the way through, and taste for salt.',
          ),
          greens.length > 0 && `Stir in ${the(greens)} for the last 2 minutes, until wilted.`,
          base && `Microwave ${the([base])}, covered, until hot all the way through.`,
          bread && `Warm ${the([bread])} in a dry skillet for 1 minute a side.`,
          sentence(
            base ? `Serve it over ${the([base])}` : 'Serve it in bowls',
            bread && ` with ${the([bread])} on the side`,
            topping.length > 0 && `, topped with ${the(topping)}`,
            '.',
          ),
        ],
      };
    },
  },
  {
    id: 'pasta-toss',
    family: 'pasta',
    taste: 'savory',
    served: 'hot',
    minutes: 15,
    blurb: 'Everything into one skillet with a splash of water, lid on, five minutes.',
    slots: [
      slot('base', ['pasta'], { required: true }),
      slot('sauce', ['tomato-sauce', 'meat-sauce', 'cream-sauce', 'pesto']),
      slot('aromatic', ['aromatic'], { max: 2 }),
      slot('veg', ['veg'], { max: 2 }),
      slot('protein', [...MEATS, 'fish', 'seafood', 'beans'], { max: 2 }),
      slot('greens', ['greens']),
      slot('cream', ['cream']),
      slot('cheese', ['cheese'], { max: 2 }),
      slot('finish', ['herb', 'citrus'], { max: 2 }),
    ],
    write(p) {
      const base = p.need('base');
      const softened = p.of('aromatic', 'veg');
      const protein = p.of('protein');
      const greens = p.of('greens');
      const cheese = p.of('cheese');
      const herbs = p.of('finish');
      const heroes = p.of('protein', 'veg', 'greens', 'sauce', 'cheese');
      const fried = [...softened, ...protein];
      return {
        name: base.kind === 'dish' ? named(titleCase(base.display), heroes) : named('Skillet Pasta', heroes),
        basics: basicsFor(fried.length > 0 && 'oil', 'salt', 'pepper'),
        steps: [
          fried.length > 0 &&
            sentence(
              'Heat 1 tablespoon of oil in a large skillet over medium heat.',
              softened.length > 0 && ` Add ${the(softened)} and cook for 5 minutes, until tender.`,
              protein.length > 0 && ` Add ${the(protein)} and cook for 2 minutes.`,
            ),
          `${fried.length > 0 ? 'Add' : 'Put'} ${the([base, ...p.of('sauce', 'cream')])}${fried.length > 0 ? '' : ' in a large skillet'} with a splash of water, cover, and cook for 5 minutes, stirring now and then, until everything is hot all the way through.`,
          greens.length > 0 && `Stir in ${the(greens)} until wilted.`,
          cheese.length > 0 && `Take it off the heat and stir in ${the(cheese)}.`,
          sentence('Season with salt and pepper', herbs.length > 0 && ` and scatter ${the(herbs)} over the top`, '.'),
        ],
      };
    },
  },
  {
    id: 'pasta-bake',
    family: 'pasta',
    taste: 'savory',
    served: 'hot',
    minutes: 40,
    blurb: 'The one dinner that gets better after a night in the fridge.',
    slots: [
      slot('base', ['pasta'], { required: true }),
      slot('binder', ['tomato-sauce', 'meat-sauce', 'cream-sauce', 'cream'], { max: 2 }),
      slot('protein', [...MEATS, 'fish', 'beans'], { max: 2 }),
      slot('veg', ['veg'], { max: 2 }),
      slot('greens', ['greens']),
      slot('cheese', ['cheese'], { max: 2 }),
      slot('finish', ['herb']),
    ],
    needsOneOf: ['binder', 'cheese'],
    write(p) {
      const base = p.need('base');
      const veg = p.of('veg');
      const cheese = p.of('cheese');
      const herbs = p.of('finish');
      const heroes = p.of('protein', 'veg', 'greens', 'binder', 'cheese');
      return {
        name: base.kind === 'dish' ? named(`${titleCase(base.display)} Bake`, heroes) : named('Pasta Bake', heroes),
        basics: ['oil', 'salt', 'pepper'],
        steps: [
          `Heat the oven to ${temp(375)} and lightly oil a baking dish.`,
          veg.length > 0 && `Cook ${the(veg)} in a skillet with 1 tablespoon of oil for 5 minutes, until tender.`,
          `Mix ${the([base, ...p.of('binder', 'protein', 'veg', 'greens')])} in the baking dish, season with salt and pepper, and spread it out.`,
          cheese.length > 0 && `Scatter ${the(cheese)} over the top.`,
          'Cover with foil and bake for 20 minutes, then uncover and bake for 10 minutes more, until bubbling and hot all the way through.',
          sentence('Let it stand for 5 minutes', herbs.length > 0 && ` and scatter ${the(herbs)} over the top`, ' before serving.'),
        ],
      };
    },
  },
  {
    id: 'rice-bake',
    taste: 'savory',
    served: 'hot',
    minutes: 35,
    blurb: 'Rice, something creamy, a hot oven. The edges go crisp and nobody misses the first meal.',
    slots: [
      slot('base', ['rice'], { required: true }),
      slot('binder', ['cream-sauce', 'meat-sauce', 'tomato-sauce', 'cream'], { max: 2 }),
      slot('protein', [...MEATS, 'beans'], { max: 2 }),
      slot('veg', ['veg'], { max: 2 }),
      slot('greens', ['greens']),
      slot('cheese', ['cheese'], { max: 2 }),
      slot('finish', ['herb']),
    ],
    needsOneOf: ['binder', 'cheese'],
    write(p) {
      const veg = p.of('veg');
      const cheese = p.of('cheese');
      const herbs = p.of('finish');
      return {
        name: named('Rice Bake', p.of('protein', 'veg', 'greens', 'binder', 'cheese')),
        basics: ['oil', 'salt', 'pepper'],
        steps: [
          `Heat the oven to ${temp(375)} and lightly oil a baking dish.`,
          veg.length > 0 && `Cook ${the(veg)} in a skillet with 1 tablespoon of oil for 5 minutes, until tender.`,
          `Mix ${the([p.need('base'), ...p.of('binder', 'protein', 'veg', 'greens')])} in the baking dish with a splash of water, season with salt and pepper, and spread it out.`,
          cheese.length > 0 && `Scatter ${the(cheese)} over the top.`,
          'Cover with foil and bake for 20 minutes, then uncover and bake for 10 minutes more, until bubbling and hot all the way through.',
          sentence('Let it stand for 5 minutes', herbs.length > 0 && ` and scatter ${the(herbs)} over the top`, ' before serving.'),
        ],
      };
    },
  },
  {
    id: 'nachos',
    taste: 'savory',
    served: 'hot',
    minutes: 15,
    blurb: 'Layers, not a pile: a base, then cheese, then everything else.',
    slots: [
      slot('base', ['chips'], { required: true }),
      slot('cheese', ['cheese'], { required: true, max: 2 }),
      slot('protein', [...MEATS, 'beans'], { max: 2 }),
      slot('chili', ['meat-sauce']),
      slot('veg', ['veg']),
      slot('raw', ['raw'], { max: 2 }),
      slot('dip', ['dip'], { max: 2 }),
      slot('cream', ['cream']),
      slot('finish', ['herb', 'citrus']),
    ],
    write(p) {
      const toppings = p.of('protein', 'chili', 'veg');
      const cold = p.of('raw', 'dip', 'cream', 'finish');
      return {
        name: named('Nachos', toppings.length > 0 ? toppings : p.of('cheese')),
        basics: [],
        steps: [
          `Heat the oven to ${temp(400)} and spread ${the([p.need('base')])} on a sheet pan.`,
          toppings.length > 0
            ? `Scatter ${the(toppings)} over the top, then ${the(p.of('cheese'))}.`
            : `Scatter ${the(p.of('cheese'))} over the top.`,
          'Bake for 8 to 10 minutes, until melted and the toppings are hot all the way through.',
          cold.length > 0 && `Top with ${the(cold)} right before serving.`,
        ],
      };
    },
  },
  {
    id: 'quesadillas',
    taste: 'savory',
    served: 'hot',
    minutes: 15,
    blurb: 'Cheese is the glue. Whatever goes inside only has to get hot.',
    slots: [
      slot('base', ['tortilla', 'flatbread'], { required: true }),
      slot('cheese', ['cheese'], { required: true, max: 2 }),
      slot('filling', [...MEATS, 'beans', 'seafood'], { max: 2 }),
      slot('chili', ['meat-sauce']),
      slot('veg', ['veg', 'greens']),
      slot('side', ['dip', 'cream'], { max: 2 }),
      slot('finish', ['herb']),
    ],
    write(p) {
      const filling = p.of('filling', 'chili', 'veg');
      const side = p.of('side', 'finish');
      return {
        name: named('Quesadillas', filling.length > 0 ? filling : p.of('cheese')),
        basics: ['oil'],
        steps: [
          filling.length > 0 &&
            `Heat ${the(filling)} in a skillet over medium heat for 4 to 5 minutes, stirring, until hot all the way through.`,
          sentence(
            `Lay out ${the([p.need('base')])} and scatter ${the(p.of('cheese'))} over half of each`,
            filling.length > 0 && ', add the hot filling',
            ', and fold them over.',
          ),
          'Wipe out the skillet, add a little oil, and cook them over medium heat for 2 to 3 minutes a side, until golden, melted, and hot all the way through.',
          sentence('Cut into quarters', side.length > 0 && ` and serve with ${the(side)}`, '.'),
        ],
      };
    },
  },
  {
    id: 'wraps',
    taste: 'savory',
    served: 'hot',
    minutes: 15,
    blurb: 'Hot filling, cold crunch, and a warm wrap around both.',
    slots: [
      slot('base', ['tortilla', 'flatbread'], { required: true }),
      slot('protein', PROTEINS, { max: 2 }),
      slot('chili', ['meat-sauce']),
      slot('veg', ['veg']),
      slot('sauce', ['condiment']),
      slot('cheese', ['cheese']),
      slot('raw', ['raw'], { max: 2 }),
      slot('cold', ['dip', 'cream', 'dressing'], { max: 2 }),
      slot('finish', ['herb', 'citrus']),
    ],
    needsOneOf: ['protein', 'chili'],
    write(p) {
      const sauce = p.one('sauce');
      const cheese = p.of('cheese');
      const cold = p.of('raw', 'cold', 'finish');
      return {
        name: named('Warm Wraps', p.of('protein', 'chili', 'veg')),
        basics: ['oil', 'salt'],
        steps: [
          `Heat 1 tablespoon of oil in a skillet over medium-high heat. Add ${the(p.of('protein', 'chili', 'veg'))} and a pinch of salt and cook, stirring, for 5 minutes, until hot all the way through.`,
          sauce && `Stir in ${the([sauce])}.`,
          `Warm ${the([p.need('base')])} in a dry skillet for 30 seconds a side.`,
          sentence('Spoon the hot filling down the middle', cheese.length > 0 && ` and add ${the(cheese)}`, '.'),
          cold.length > 0 ? `Add ${the(cold)} last, cold, and fold to close.` : 'Fold to close and eat while warm.',
        ],
      };
    },
  },
  {
    id: 'sandwiches',
    taste: 'savory',
    served: 'hot',
    minutes: 15,
    blurb: 'Pressed in a skillet until the outside is crisp and the middle is hot.',
    slots: [
      slot('base', ['bread', 'flatbread'], { required: true, ingredientOnly: true }),
      slot('protein', [...MEATS, 'fish', 'seafood'], { max: 2 }),
      slot('egg', ['egg']),
      slot('cheese', ['cheese'], { max: 2 }),
      slot('spread', ['condiment', 'pesto'], { max: 2 }),
      slot('raw', ['raw'], { max: 2 }),
    ],
    needsOneOf: ['protein', 'cheese', 'egg'],
    write(p) {
      const egg = p.one('egg');
      const spread = p.of('spread');
      const raw = p.of('raw');
      return {
        name: named('Hot Sandwiches', p.of('protein', 'egg', 'cheese')),
        basics: ['butter'],
        steps: [
          egg && `Fry ${the([egg])} in a little butter over medium heat until the whites and yolks are fully set.`,
          clauses(
            `Split or slice ${the([p.need('base')])}`,
            spread.length > 0 && `spread the insides with ${the(spread)}`,
            `fill with ${the(p.of('protein', 'egg', 'cheese'))}`,
          ),
          'Butter the outsides and cook in a skillet over medium heat for 3 to 4 minutes a side, pressing down with a spatula, until golden and hot all the way through.',
          raw.length > 0 && `Open each one, tuck in ${the(raw)}, and serve.`,
        ],
      };
    },
  },
  {
    id: 'open-face',
    family: 'meat-in-sauce',
    taste: 'savory',
    served: 'hot',
    minutes: 15,
    blurb: 'The diner classic: hot meat on toast, smothered, with a fork.',
    slots: [
      slot('base', ['bread'], { required: true, ingredientOnly: true }),
      slot('sauce', ['gravy', 'meat-sauce'], { required: true }),
      slot('protein', MEATS, { max: 2 }),
      slot('side', ['potato', 'veg'], { max: 2, ingredientOnly: true }),
      slot('cheese', ['cheese']),
      slot('finish', ['herb']),
    ],
    write(p) {
      const sauce = p.need('sauce');
      const protein = p.of('protein');
      const side = p.of('side');
      const topping = p.of('cheese', 'finish');
      return {
        name: named('Open-Face Hot Sandwiches', [...protein, sauce]),
        basics: [],
        steps: [
          protein.length > 0
            ? `Warm ${the([sauce])} in a saucepan over medium heat. Add ${the(protein)} and simmer for 5 minutes, until hot all the way through.`
            : `Warm ${the([sauce])} in a saucepan over medium heat, stirring, until it bubbles and is hot all the way through.`,
          side.length > 0 && `Microwave ${the(side)}, covered, until hot all the way through.`,
          `Toast ${the([p.need('base')])} and divide between plates.`,
          clauses(
            'Spoon everything from the saucepan over the top',
            topping.length > 0 && `scatter ${the(topping)} over it`,
            side.length > 0 && `serve ${the(side)} alongside`,
          ),
        ],
      };
    },
  },
  {
    id: 'smothered',
    family: 'meat-in-sauce',
    taste: 'savory',
    served: 'hot',
    minutes: 20,
    blurb: 'Slice it thick, simmer it in sauce, and it eats like it was meant to.',
    slots: [
      slot('protein', ['chicken', 'turkey', 'beef', 'pork', 'ham', 'lamb', 'sausage'], { required: true, max: 2 }),
      slot('sauce', ['gravy', 'meat-sauce', 'tomato-sauce', 'cream-sauce'], { required: true }),
      slot('veg', ['veg']),
      slot('greens', ['greens']),
      slot('base', ['rice', 'potato', 'pasta', 'grain', 'bread']),
      slot('cheese', ['cheese']),
      slot('finish', ['herb']),
    ],
    write(p) {
      const [first, ...more] = p.of('protein');
      const sauce = p.need('sauce');
      const veg = p.one('veg');
      const greens = p.one('greens');
      const base = p.one('base');
      const cheese = p.one('cheese');
      return {
        name: named(`Smothered ${titleCase((first ?? sauce).display)}`, [...more, sauce]),
        basics: basicsFor(veg && 'oil'),
        steps: [
          `Slice or chop ${the(p.of('protein'))} into thick pieces.`,
          veg && `Heat 1 tablespoon of oil in a skillet over medium heat. Add ${the([veg])} and cook for 5 minutes, until tender.`,
          sentence(
            veg ? `Add ${the([sauce])} and the pieces` : `Put ${the([sauce])} and the pieces in a skillet over medium heat`,
            greens && `, with ${the([greens])} on top`,
            ', cover, and simmer for 8 to 10 minutes, turning once, until everything is hot all the way through.',
          ),
          cheese && `Scatter ${the([cheese])} over the top and cover for 1 minute to melt.`,
          base &&
            (isBread(base) && base.kind === 'ingredient'
              ? `Toast ${the([base])}, divide between plates, and spoon everything over the top.`
              : `Microwave ${the([base])}, covered, until hot all the way through, divide between plates, and spoon everything over the top.`),
          finish(p.of('finish')),
        ],
      };
    },
  },
  {
    id: 'savory-bread-pudding',
    taste: 'savory',
    served: 'hot',
    minutes: 50,
    blurb: 'Stale bread is the point, not the problem. It soaks up everything.',
    slots: [
      slot('base', ['bread'], { required: true }),
      slot('egg', ['egg'], { required: true }),
      slot('liquid', ['milk']),
      slot('protein', MEATS, { max: 2 }),
      slot('veg', ['veg'], { max: 2 }),
      slot('greens', ['greens']),
      slot('cheese', ['cheese'], { max: 2 }),
      slot('finish', ['herb']),
    ],
    write(p) {
      const liquid = p.one('liquid');
      const fill = p.of('protein', 'veg', 'greens', 'cheese');
      const herbs = p.of('finish');
      return {
        name: named('Savory Bread Pudding', p.of('protein', 'veg', 'greens', 'cheese')),
        basics: liquid ? ['butter', 'salt', 'pepper'] : ['butter', 'salt', 'pepper', 'milk'],
        steps: [
          `Heat the oven to ${temp(350)} and butter a baking dish.`,
          sentence(`Tear ${the([p.need('base')])} into bite-size pieces and spread them in the dish`, fill.length > 0 && ` with ${the(fill)}`, '.'),
          `Whisk ${the([p.need('egg')])} with ${liquid ? the([liquid]) : '1 1/2 cups of milk'} and a pinch of salt and pepper, pour it over, and press down so everything soaks.`,
          'Bake for 40 to 45 minutes, until puffed, golden, set in the center, and hot all the way through.',
          sentence('Let it rest for 5 minutes', herbs.length > 0 && ` and scatter ${the(herbs)} over the top`, '.'),
        ],
      };
    },
  },
  {
    id: 'frittata',
    family: 'egg-pan',
    taste: 'savory',
    served: 'hot',
    minutes: 25,
    blurb: 'Egg holds it together, everything else is the filling. Good hot, better cold tomorrow.',
    slots: [
      slot('egg', ['egg'], { required: true }),
      slot('veg', ['veg'], { max: 2 }),
      slot('protein', [...MEATS, 'fish'], { max: 2 }),
      slot('potato', ['potato'], { ingredientOnly: true }),
      slot('pasta', ['pasta'], { ingredientOnly: true }),
      slot('greens', ['greens']),
      slot('cheese', ['cheese'], { max: 2 }),
      slot('finish', ['herb'], { max: 2 }),
    ],
    needsOneOf: ['veg', 'protein', 'potato', 'pasta', 'greens', 'cheese'],
    write(p) {
      const veg = p.of('veg');
      const warmed = p.of('protein', 'potato', 'pasta', 'greens');
      const cheese = p.of('cheese');
      const herbs = p.of('finish');
      return {
        name: named('Frittata', p.of('protein', 'veg', 'greens', 'potato', 'pasta', 'cheese')),
        basics: ['oil', 'salt', 'pepper'],
        steps: [
          `Heat the oven to ${temp(400)}.`,
          `Beat ${the([p.need('egg')])} with a pinch of salt and pepper${herbs.length > 0 ? ` and ${the(herbs)}` : ''}.`,
          sentence(
            'Heat 1 tablespoon of oil in an ovenproof skillet over medium heat.',
            veg.length > 0 && ` Add ${the(veg)} and cook for 5 minutes, until tender.`,
            warmed.length > 0 && ` Add ${the(warmed)} and cook for 3 minutes, until hot all the way through.`,
            ' Pour in the beaten mixture',
            cheese.length > 0 && ` and scatter ${the(cheese)} on top`,
            '.',
          ),
          'Cook for 2 minutes without stirring, then move the skillet to the oven for 10 to 12 minutes, until the center is fully set and it is hot all the way through.',
        ],
      };
    },
  },
  {
    id: 'scramble',
    family: 'egg-pan',
    taste: 'savory',
    served: 'hot',
    minutes: 10,
    blurb: 'Low heat, slow stirring, and whatever is left in the fridge.',
    slots: [
      slot('egg', ['egg'], { required: true }),
      slot('protein', [...MEATS, 'fish']),
      slot('veg', ['veg']),
      slot('greens', ['greens']),
      slot('cheese', ['cheese']),
      slot('side', ['condiment', 'dip']),
      slot('finish', ['herb']),
    ],
    needsOneOf: ['protein', 'veg', 'greens', 'cheese'],
    write(p) {
      const fill = p.of('protein', 'veg', 'greens');
      const cheese = p.of('cheese');
      const side = p.of('side');
      const herbs = p.of('finish');
      return {
        name: named('Scramble', p.of('protein', 'veg', 'greens', 'cheese')),
        basics: ['butter', 'salt', 'pepper'],
        steps: [
          `Beat ${the([p.need('egg')])} with a pinch of salt and pepper.`,
          sentence(
            'Melt 1 tablespoon of butter in a skillet over medium heat.',
            fill.length > 0 && ` Add ${the(fill)} and cook for 3 to 4 minutes, until hot all the way through.`,
            ' Pour in the beaten mixture.',
          ),
          'Turn the heat to low and stir slowly until fully cooked, with no runny parts, and hot all the way through.',
          cheese.length > 0 && `Fold in ${the(cheese)} and take the skillet off the heat.`,
          (side.length > 0 || herbs.length > 0) &&
            sentence('Serve', herbs.length > 0 && ` with ${the(herbs)} on top`, side.length > 0 && ` and ${the(side)} on the side`, '.'),
        ],
      };
    },
  },
  {
    id: 'bowls',
    taste: 'savory',
    served: 'hot',
    minutes: 15,
    blurb: 'A hot base, hot toppings, something cold and sharp on the side.',
    slots: [
      slot('base', ['rice', 'grain'], { required: true }),
      slot('protein', PROTEINS, { max: 2 }),
      slot('veg', ['veg', 'greens'], { max: 2 }),
      slot('egg', ['boiled-egg']),
      slot('raw', ['raw'], { max: 2 }),
      slot('cheese', ['cheese']),
      slot('sauce', ['dip', 'dressing', 'pesto', 'stir-fry-sauce']),
      slot('finish', ['herb', 'citrus'], { max: 2 }),
    ],
    write(p) {
      const base = p.need('base');
      const hot = p.of('protein', 'veg');
      const cold = p.of('egg', 'raw', 'cheese');
      const sauce = p.one('sauce');
      const herbs = p.of('finish');
      return {
        name: named(`${titleCase(base.display)} Bowls`, p.of('protein', 'veg', 'egg', 'raw', 'cheese', 'sauce', 'finish')),
        basics: basicsFor(hot.length > 0 && 'oil', 'salt'),
        steps: [
          `Microwave ${the([base])}, covered with a damp paper towel, until hot all the way through, then divide it between bowls.`,
          hot.length > 0 &&
            `Heat 1 tablespoon of oil in a skillet over medium-high heat and cook ${the(hot)} for 4 to 5 minutes, until hot all the way through. Pile everything on top.`,
          cold.length > 0 && `Add ${the(cold)} on the side, cold.`,
          clauses(
            'Season with salt',
            sauce && `spoon ${the([sauce])} over the top`,
            herbs.length > 0 && `finish with ${the(herbs)}`,
          ),
        ],
      };
    },
  },
  {
    id: 'salad',
    taste: 'savory',
    served: 'cold',
    minutes: 10,
    blurb: 'Cold leftovers on crisp leaves, with something crunchy on top.',
    slots: [
      slot('base', ['raw'], { required: true, max: 2 }),
      slot('veg', ['veg'], { max: 2 }),
      slot('protein', PROTEINS, { max: 2 }),
      slot('egg', ['boiled-egg']),
      slot('cheese', ['cheese'], { max: 2 }),
      slot('crunch', ['bread', 'flatbread', 'chips'], { ingredientOnly: true }),
      slot('sauce', ['dressing', 'dip', 'pesto']),
      slot('finish', ['herb', 'citrus'], { max: 2 }),
    ],
    write(p) {
      const crunch = p.one('crunch');
      const toppings = p.of('protein', 'egg', 'cheese');
      const sauce = p.one('sauce');
      const herbs = p.of('finish');
      const heroes = p.of('protein', 'egg', 'cheese', 'veg', 'sauce', 'crunch');
      return {
        name: named('Big Salad', heroes.length > 0 ? heroes : p.of('base')),
        basics: sauce ? [] : ['oil', 'salt'],
        steps: [
          crunch &&
            (crunch.form === 'chips'
              ? `Crush ${the([crunch])} lightly and set them aside.`
              : `Cut ${the([crunch])} into small cubes, toast them in a dry skillet over medium heat for 5 minutes until crisp, and let them cool.`),
          `Toss ${the(p.of('base', 'veg'))} in a large bowl.`,
          toppings.length > 0 && `Add ${the(toppings)} on top, cold from the fridge.`,
          clauses(
            sauce ? `Dress it with ${the([sauce])}` : 'Dress it with a drizzle of oil and a pinch of salt',
            crunch && `scatter ${the([crunch])} over the top`,
            herbs.length > 0 && `finish with ${the(herbs)}`,
          ),
        ],
      };
    },
  },
  {
    id: 'sheet-pan',
    taste: 'savory',
    served: 'hot',
    minutes: 35,
    blurb: 'One pan, high heat, and no stirring. The oven does the work.',
    slots: [
      slot('veg', ['veg'], { max: 3 }),
      slot('potato', ['potato'], { ingredientOnly: true, rejects: /\bmash/ }),
      slot('aromatic', ['aromatic'], { max: 2 }),
      slot('protein', ['sausage', 'chicken', 'turkey', 'ham', 'pork', 'beef', 'lamb', 'bacon', 'beans', 'tofu'], { max: 2 }),
      slot('finish', ['herb', 'citrus'], { max: 2 }),
    ],
    needsOneOf: ['veg', 'potato'],
    write(p) {
      const protein = p.of('protein');
      return {
        name: named('Sheet-Pan Supper', p.of('protein', 'veg', 'potato')),
        basics: ['oil', 'salt', 'pepper'],
        steps: [
          `Heat the oven to ${temp(425)}.`,
          `Chop ${the(p.of('potato', 'veg', 'aromatic'))} into bite-size pieces, toss with 2 tablespoons of oil and a pinch of salt and pepper, and spread them on a sheet pan with room between them.`,
          protein.length > 0
            ? 'Roast for 20 minutes, until browned at the edges.'
            : 'Roast for 25 minutes, until browned at the edges and hot all the way through.',
          protein.length > 0 && `Add ${the(protein)}, toss, and roast for 8 to 10 minutes more, until everything is hot all the way through.`,
          finish(p.of('finish')),
        ],
      };
    },
  },
  {
    id: 'potato-cakes',
    family: 'potato-skillet',
    taste: 'savory',
    served: 'hot',
    minutes: 20,
    blurb: 'Smash, bind, flatten, fry. The best thing that can happen to cold potatoes.',
    slots: [
      slot('base', ['potato'], { required: true }),
      slot('egg', ['egg']),
      slot('protein', ['ham', 'bacon', 'sausage', 'turkey', 'chicken', 'beef', 'fish', 'seafood']),
      slot('veg', ['veg', 'greens']),
      slot('cheese', ['cheese']),
      slot('finish', ['herb']),
      slot('side', ['cream', 'condiment', 'dip']),
    ],
    write(p) {
      const chopped = p.of('protein', 'veg', 'cheese', 'finish');
      const egg = p.one('egg');
      const side = p.of('side');
      return {
        name: named('Potato Cakes', p.of('protein', 'veg', 'cheese')),
        basics: ['flour', 'oil', 'salt'],
        steps: [
          `Smash ${the([p.need('base')])} in a bowl.`,
          chopped.length > 0 && `Chop ${the(chopped)} small and add to the bowl.`,
          sentence('Add ', egg && `${the([egg])} and `, '3 tablespoons of flour and a pinch of salt, and mix until it holds together.'),
          'Shape into 6 flat rounds about 1/2 inch thick.',
          'Heat 2 tablespoons of oil in a skillet over medium heat and fry them for 4 minutes a side, until golden and hot all the way through.',
          side.length > 0 && `Serve with ${the(side)}.`,
        ],
      };
    },
  },
  {
    id: 'loaded-potatoes',
    family: 'potato-bake',
    taste: 'savory',
    served: 'hot',
    minutes: 25,
    blurb: 'Everything piled on, a hot oven, and something cool on top.',
    slots: [
      slot('base', ['potato'], { required: true }),
      slot('protein', [...MEATS, 'beans']),
      slot('chili', ['meat-sauce']),
      slot('veg', ['veg']),
      slot('cheese', ['cheese'], { max: 2 }),
      slot('cold', ['cream', 'dip'], { max: 2 }),
      slot('sauce', ['condiment']),
      slot('finish', ['herb']),
    ],
    needsOneOf: ['protein', 'chili', 'cheese'],
    write(p) {
      const toppings = p.of('protein', 'chili', 'veg');
      const cheese = p.of('cheese');
      const cold = p.of('cold', 'sauce', 'finish');
      return {
        name: named('Loaded Potatoes', p.of('protein', 'chili', 'cheese', 'veg')),
        basics: ['oil', 'salt'],
        steps: [
          `Heat the oven to ${temp(425)}.`,
          `Lightly oil a baking dish, spread ${the([p.need('base')])} in it, breaking up any big pieces, and season with salt.`,
          toppings.length > 0
            ? sentence(`Top with ${the(toppings)}`, cheese.length > 0 && `, then ${the(cheese)}`, '.')
            : `Top with ${the(cheese)}.`,
          'Bake for 15 to 20 minutes, until bubbling and hot all the way through.',
          cold.length > 0 ? `Finish with ${the(cold)}.` : 'Serve hot.',
        ],
      };
    },
  },
  {
    id: 'potato-topped-pie',
    family: 'potato-bake',
    taste: 'savory',
    served: 'hot',
    minutes: 40,
    blurb: 'The classic use for a big dinner: meat underneath, potatoes on top, baked until the ridges catch.',
    slots: [
      slot('top', ['potato'], { required: true }),
      slot('protein', [...MEATS, 'beans'], { max: 2 }),
      slot('sauce', ['gravy', 'meat-sauce', 'tomato-sauce', 'cream-sauce']),
      slot('veg', ['veg'], { max: 2 }),
      slot('greens', ['greens']),
      slot('cheese', ['cheese']),
    ],
    needsOneOf: ['protein', 'veg'],
    write(p) {
      const sauce = p.one('sauce');
      const cheese = p.of('cheese');
      return {
        name: named('Potato-Topped Pie', p.of('protein', 'veg', 'greens')),
        basics: sauce ? ['butter', 'salt', 'pepper'] : ['butter', 'salt', 'pepper', 'broth or water'],
        steps: [
          `Heat the oven to ${temp(400)}.`,
          `Mix ${the(p.of('protein', 'veg', 'greens'))} with ${sauce ? the([sauce]) : '1/2 cup of broth or water'} in a baking dish and season with salt and pepper.`,
          sentence(
            `Mix ${the([p.need('top')])} with 1 tablespoon of butter, breaking up any big pieces, then spread the mixture over the filling`,
            cheese.length > 0 && ` and scatter ${the(cheese)} on top`,
            '.',
          ),
          'Bake for 25 to 30 minutes, until the top is golden and the filling is bubbling and hot all the way through.',
          'Let it rest for 5 minutes before serving.',
        ],
      };
    },
  },
  {
    id: 'fritters',
    taste: 'savory',
    served: 'hot',
    minutes: 20,
    blurb: 'Chop it fine, bind it, fry it in spoonfuls. Works with almost any vegetable.',
    slots: [
      slot('veg', ['veg', 'greens'], { required: true, max: 2 }),
      slot('egg', ['egg']),
      slot('protein', ['ham', 'bacon', 'turkey', 'chicken', 'fish', 'seafood']),
      slot('cheese', ['cheese']),
      slot('finish', ['herb']),
      slot('side', ['cream', 'dip', 'condiment', 'yogurt']),
    ],
    write(p) {
      const egg = p.one('egg');
      const mixedIn = p.of('cheese', 'finish');
      const side = p.of('side');
      return {
        name: named('Fritters', p.of('veg', 'protein', 'cheese')),
        basics: ['flour', 'oil', 'salt'],
        steps: [
          `Chop ${the(p.of('veg', 'protein'))} finely and put everything in a bowl.`,
          sentence(
            'Stir in ',
            egg && `${the([egg])}, `,
            mixedIn.length > 0 && `${the(mixedIn)}, `,
            '1/2 cup of flour, and a pinch of salt',
            !egg && ', with 1/4 cup of water',
            ', until everything is coated in a thick batter.',
          ),
          'Heat 1/4 inch of oil in a skillet over medium heat. Drop in heaping spoonfuls, flatten them a little, and fry for 3 minutes a side, until golden and hot all the way through.',
          clauses('Drain on paper towels', 'sprinkle with salt', side.length > 0 && `serve with ${the(side)}`),
        ],
      };
    },
  },
  {
    id: 'flatbread-pizzas',
    taste: 'savory',
    served: 'hot',
    minutes: 15,
    blurb: 'A flatbread, whatever sauce is open, and every odd bit of cheese in the drawer.',
    slots: [
      slot('base', ['flatbread', 'tortilla', 'bread'], { required: true, ingredientOnly: true }),
      slot('sauce', ['tomato-sauce', 'pesto', 'meat-sauce', 'cream-sauce'], { required: true }),
      slot('cheese', ['cheese'], { required: true, max: 2 }),
      slot('protein', MEATS, { max: 2 }),
      slot('veg', ['veg'], { max: 2 }),
      slot('greens', ['greens']),
      slot('finish', ['herb']),
    ],
    write(p) {
      const toppings = p.of('protein', 'veg', 'greens');
      const herbs = p.of('finish');
      return {
        name: named('Flatbread Pizzas', toppings.length > 0 ? toppings : p.of('cheese')),
        basics: [],
        steps: [
          `Heat the oven to ${temp(425)}.`,
          `Lay ${the([p.need('base')])} on a sheet pan, splitting anything thick, and spread ${the([p.need('sauce')])} over the top.`,
          toppings.length > 0 ? `Add ${the(toppings)}, then ${the(p.of('cheese'))}.` : `Add ${the(p.of('cheese'))}.`,
          'Bake for 8 to 10 minutes, until the edges are crisp and everything is melted and hot all the way through.',
          herbs.length > 0 ? `Scatter ${the(herbs)} over the top and cut into slices.` : 'Cut into slices.',
        ],
      };
    },
  },
  {
    id: 'french-toast',
    family: 'sweet-bread',
    taste: 'sweet',
    served: 'hot',
    minutes: 15,
    blurb: 'Day-old bread soaks it up best. That is the whole secret.',
    slots: [
      slot('base', ['bread'], { required: true, ingredientOnly: true }),
      slot('egg', ['egg'], { required: true }),
      slot('liquid', ['milk']),
      slot('topping', ['fruit', 'fresh-fruit', 'sweet-sauce', 'spread', 'chocolate', 'yogurt', 'ice-cream'], { max: 2 }),
    ],
    write(p) {
      const liquid = p.one('liquid');
      const topping = p.of('topping');
      return {
        name: named('French Toast', topping),
        basics: liquid ? ['butter', 'sugar', 'salt'] : ['butter', 'sugar', 'salt', 'milk'],
        steps: [
          `Whisk ${the([p.need('egg')])} with ${liquid ? the([liquid]) : '1/2 cup of milk'}, 1 tablespoon of sugar, and a pinch of salt in a shallow dish.`,
          `Slice ${the([p.need('base')])} if needed, then soak the slices in the mixture for 30 seconds a side.`,
          'Melt 1 tablespoon of butter in a skillet over medium heat and cook them for 3 minutes a side, until golden, with no wet batter left in the middle, and hot all the way through.',
          topping.length > 0 ? `Serve topped with ${the(topping)}.` : 'Dust with a little sugar and serve.',
        ],
      };
    },
  },
  {
    id: 'bread-pudding',
    family: 'sweet-bread',
    taste: 'sweet',
    served: 'hot',
    minutes: 50,
    blurb: 'Stale bread, a sweet custard, and a crisp top. Dessert from almost nothing.',
    slots: [
      slot('base', ['bread'], { required: true, ingredientOnly: true }),
      slot('egg', ['egg'], { required: true }),
      slot('liquid', ['milk']),
      slot('mix', ['fruit', 'chocolate', 'spread'], { max: 2 }),
      slot('serve', ['sweet-sauce', 'ice-cream']),
    ],
    write(p) {
      const liquid = p.one('liquid');
      const mix = p.of('mix');
      const serve = p.of('serve');
      return {
        name: named('Bread Pudding', p.of('mix', 'serve')),
        basics: liquid ? ['butter', 'sugar'] : ['butter', 'sugar', 'milk'],
        steps: [
          `Heat the oven to ${temp(350)} and butter a baking dish.`,
          sentence(`Tear ${the([p.need('base')])} into bite-size pieces and spread them in the dish`, mix.length > 0 && ` with ${the(mix)}`, '.'),
          `Whisk ${the([p.need('egg')])} with ${liquid ? the([liquid]) : '2 cups of milk'} and 1/3 cup of sugar, pour it over, and press down so everything soaks.`,
          'Bake for 40 to 45 minutes, until puffed, golden, set in the center, and hot all the way through.',
          serve.length > 0 ? `Serve warm with ${the(serve)}.` : 'Serve warm.',
        ],
      };
    },
  },
  {
    id: 'fruit-crisp',
    taste: 'sweet',
    served: 'hot',
    minutes: 40,
    blurb: 'Soft fruit underneath, a buttery crumb on top. The oven fixes tired fruit.',
    slots: [
      slot('fruit', ['fruit'], { required: true, max: 2 }),
      slot('topping', ['cereal', 'dessert']),
      slot('serve', ['ice-cream', 'yogurt', 'sweet-sauce'], { max: 2 }),
    ],
    write(p) {
      const topping = p.one('topping');
      const serve = p.of('serve');
      return {
        name: named('Fruit Crisp', p.of('fruit', 'topping')),
        basics: ['butter', 'sugar', 'flour'],
        steps: [
          `Heat the oven to ${temp(375)}.`,
          `Cut ${the(p.of('fruit'))} into bite-size pieces, toss with 1 tablespoon of sugar, and spread in a small baking dish.`,
          sentence(
            'Rub together 1/2 cup of flour, 1/4 cup of sugar, and 4 tablespoons of cold butter until crumbly',
            topping && `, then stir in ${the([topping])}, broken into small pieces`,
            '. Scatter it over the top.',
          ),
          'Bake for 30 to 35 minutes, until golden, bubbling, and hot all the way through.',
          serve.length > 0 ? `Serve warm with ${the(serve)}.` : 'Serve warm.',
        ],
      };
    },
  },
  {
    id: 'trifle',
    family: 'sweet-bowl',
    taste: 'sweet',
    served: 'cold',
    minutes: 10,
    blurb: 'Dessert that is really just assembly. Nobody needs to know how it started.',
    slots: [
      slot('base', ['dessert'], { required: true }),
      slot('fruit', ['fruit', 'fresh-fruit'], { max: 2 }),
      slot('dairy', ['yogurt']),
      slot('sauce', ['sweet-sauce'], { max: 2 }),
      slot('extra', ['chocolate', 'spread']),
    ],
    needsOneOf: ['fruit', 'dairy', 'sauce'],
    write(p) {
      const base = p.need('base');
      return {
        name: named('Trifle', [base, ...p.of('fruit')]),
        basics: [],
        steps: [
          `Break ${the([base])} into bite-size pieces.`,
          `Layer the pieces in glasses or a bowl with ${the(p.of('fruit', 'dairy', 'sauce', 'extra'))}, repeating until everything is used.`,
          'Chill for 15 minutes if you can wait, then serve cold.',
        ],
      };
    },
  },
  {
    id: 'yogurt-bowls',
    family: 'sweet-bowl',
    taste: 'sweet',
    served: 'cold',
    minutes: 5,
    blurb: 'Breakfast, or dessert, depending on how the evening is going.',
    slots: [
      slot('base', ['yogurt'], { required: true }),
      slot('topping', ['fruit', 'fresh-fruit', 'dessert', 'chocolate', 'spread', 'sweet-sauce', 'cereal'], { max: 3 }),
    ],
    write(p) {
      const topping = p.of('topping');
      return {
        name: named('Yogurt Bowls', topping),
        basics: [],
        steps: [
          `Spoon ${the([p.need('base')])} into bowls.`,
          topping.length > 0 ? `Top with ${the(topping)}, breaking up anything big.` : 'Swirl it with the back of the spoon.',
          'Serve right away.',
        ],
      };
    },
  },
  {
    id: 'sundaes',
    family: 'sweet-bowl',
    taste: 'sweet',
    served: 'cold',
    minutes: 10,
    blurb: 'Every sweet odd and end in the kitchen, on a scoop of something cold.',
    slots: [
      slot('base', ['ice-cream'], { required: true }),
      slot('topping', ['fruit', 'fresh-fruit', 'dessert', 'chocolate', 'spread', 'sweet-sauce', 'cereal'], { max: 3 }),
    ],
    write(p) {
      const topping = p.of('topping');
      return {
        name: named('Sundaes', topping),
        basics: [],
        steps: [
          `Let ${the([p.need('base')])} soften on the counter for 5 minutes, then scoop it into bowls.`,
          topping.length > 0 ? `Top with ${the(topping)}, breaking up anything big.` : 'Add a spoon to each bowl.',
          'Serve right away.',
        ],
      };
    },
  },
  {
    id: 'snack-plate',
    taste: 'savory',
    served: 'cold',
    minutes: 10,
    blurb: 'Dinner as a spread: something to dip, something to dip it in.',
    slots: [
      slot('dip', ['dip'], { required: true, max: 2 }),
      slot('bread', ['flatbread', 'bread'], { ingredientOnly: true }),
      slot('chips', ['chips']),
      slot('cheese', ['cheese']),
    ],
    needsOneOf: ['bread', 'chips'],
    write(p) {
      const bread = p.one('bread');
      const arranged = p.of('chips', 'cheese');
      return {
        name: named('Snack Plate', p.of('dip')),
        basics: [],
        steps: [
          `Spoon ${the(p.of('dip'))} into small bowls.`,
          bread && `Warm ${the([bread])} in a dry skillet for 1 minute a side and cut into strips.`,
          sentence('Arrange ', arranged.length > 0 && `${the(arranged)} and `, 'everything else around the bowls and serve.'),
        ],
      };
    },
  },
];

const FAMILY_BY_ID = new Map(ARCHETYPES.map((archetype) => [archetype.id, archetype.family ?? archetype.id]));

/** The family a dish id belongs to. An archetype with no family is a family of one. */
export function familyOf(id: string): string {
  return FAMILY_BY_ID.get(id) ?? id;
}

/** Every form an archetype takes, in slot order. This is its row in the compatibility table. */
export function acceptedForms(archetype: Archetype): Form[] {
  return [...new Set(archetype.slots.flatMap((s) => s.accepts))];
}
