import type { CurrencyCode, Season, TripDraft } from "../contracts";
import { emptyDraft } from "./trip-input";

/** Reads a plain sentence into a draft, in the browser. No AI, no network, no cost.
 *  The rule is: one clear reading or none. Two amounts, a daily rate, a range or an odd number
 *  stays empty, and the next screen asks. A blank costs one tap. A wrong budget costs trust.
 *  ST-3B may replace this with a server reader that returns the same shape. */
const words: Record<string, number> = {
  a: 1,
  an: 1,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
};
const num = String.raw`(\d{1,3}|${Object.keys(words)
  .sort((a, b) => b.length - a.length)
  .join("|")})`;
const value = (s: string) => words[s.toLowerCase()] ?? Number(s);
const cities: Record<string, string> = {
  tokyo: "Japan",
  kyoto: "Japan",
  osaka: "Japan",
  lisbon: "Portugal",
  porto: "Portugal",
  rome: "Italy",
  venice: "Italy",
  florence: "Italy",
  paris: "France",
  madrid: "Spain",
  barcelona: "Spain",
  bangkok: "Thailand",
  bali: "Indonesia",
  athens: "Greece",
  santorini: "Greece",
  kathmandu: "Nepal",
  istanbul: "Turkey",
  sydney: "Australia",
  "mexico city": "Mexico",
  cancun: "Mexico",
};
const title = (s: string) => s.replace(/(?<![\p{L}'’])\p{L}/gu, c => c.toUpperCase());
const notPlaces =
  /^(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|mon|tues?|wed|thu|fri|sat|sun|monday|tuesday|wednesday|thursday|friday|saturday|sunday|spring|summer|fall|autumn|winter|home|here|the|my|our|next|early|late|mid)\b/i;
const symbols: Record<string, CurrencyCode> = { $: "USD", "€": "EUR", "£": "GBP", "¥": "JPY", "₹": "INR" };

function readDays(text: string): number | null {
  const found: number[] = [];
  // "a day" and "a night" are rates, so only "a week" may use the article.
  for (const m of text.matchAll(new RegExp(String.raw`(?<![\p{L}\d.,])${num}[\s-]*(day|night|week|wk)s?\b`, "giu"))) {
    if (/^an?$/i.test(m[1]) && !/week|wk/i.test(m[2])) continue;
    const before = text.slice(0, m.index);
    if (/(?:\d|\p{L}ty|\p{L}teen|\bone|\btwo|\bthree|\bfour|\bfive|\bsix|\bseven|\bten)\s*(?:-|–|to|or)\s*$/iu.test(before)) return null;
    if (/\b(?:and a half|half)\s*$/i.test(before)) return null;
    const n = value(m[1]) * (/week|wk/i.test(m[2]) ? 7 : 1) + (/night/i.test(m[2]) ? 1 : 0);
    if (!found.includes(n)) found.push(n);
  }
  return found.length === 1 && found[0] >= 1 && found[0] <= 60 ? found[0] : null;
}

/** A number that looks like money, though nothing says so: "got like 6k", "around 4,500". Years don't count. */
const loose = (text: string) =>
  /\bbudget\b\W*(?:\w+\W+)?\d/i.test(text) ||
  /(?<![\d.,])\d+(?:[.,]\d+)?\s?k\b|(?<![\d.,])(?!20[2-4]\d\b)(?:\d{1,3}(?:,\d{3})+|\d{3,6})(?![\d,]*\d|\s*(?:km|miles?|m)\b)/i.test(text);
type Money = { budget: number | null; currency?: CurrencyCode; /** Other amounts that were not used. */ others?: boolean };
/** "1500 euros" and "3k usd" say the same as "€1500" and "$3k". */
const spelled: [RegExp, string][] = [
  [/euros?|eur|€/i, "€"],
  [/pounds?|quid|gbp|£/i, "£"],
  [/dollars?|bucks|usd/i, "$"],
  [/yen|jpy/i, "¥"],
];
const marksFirst = (text: string) =>
  text.replace(
    /(?<![$€£¥₹\d.,-])(?<!(?:CA|US|A)\$\s?)(\d[\d.,]*)\s?(k)?\s?(euros?|eur|€|pounds?|quid|gbp|£|dollars?|bucks|usd|yen|jpy)(?!\p{L})/giu,
    (_, n: string, k: string | undefined, unit: string) => `${spelled.find(([r]) => r.test(unit))![1]}${n}${k ?? ""}`,
  );
function readBudget(raw: string): Money {
  const text = marksFirst(raw);
  const amounts = [
    ...text.matchAll(/(CA\$|A\$|US\$|[$€£¥₹]|\b(?:USD|EUR|GBP|JPY|NPR|INR|CAD|AUD)\b)\s?(\d[\d.,]*)\s?([-–]\s?\d[\d.,]*k?|\p{L}+)?/giu),
  ];
  if (!amounts.length) {
    // "budget 7000", with no currency. The form shows the currency beside it.
    const bare =
      /\bbudget(?:\s+(?:is|of|about|around))?\s*[:=]?\s*(\d[\d,]*)(k)?\b(?!\s*(?:[-–/]|to\b|or\b|per\b|each\b|an?\b|days?|nights?|people|\p{L}*\s*(?:left|saved|spent)))/iu.exec(
        text,
      );
    const n = bare && /^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(bare[1]) ? Number(bare[1].replaceAll(",", "")) * (bare[2] ? 1000 : 1) : 0;
    return n >= 100 ? { budget: n } : { budget: null, others: loose(text) };
  }
  const marks = new Set(amounts.map(a => a[1].toUpperCase()));
  const mark = [...marks][0];
  const currency =
    marks.size === 1
      ? mark === "CA$"
        ? "CAD"
        : mark === "A$"
          ? "AUD"
          : mark === "US$"
            ? "USD"
            : (symbols[mark] ?? (mark as CurrencyCode))
      : undefined;
  const read = amounts.map(a => readAmount(text, a, currency));
  if (amounts.length === 1) return { budget: read[0].budget, currency: read[0].said, others: read[0].budget == null };
  // Several amounts are clear only when exactly one is called the budget or the total.
  // "$5,000 to $7,000" is a range, whatever it is called.
  const range = amounts.slice(1).some((a, i) => {
    const from = amounts[i];
    return /^\s*(?:(?:to|or|and|maybe|up|[-–])\s*)+$/i.test(text.slice(from.index + from[0].indexOf(from[2]) + from[2].length, a.index));
  });
  const named = range ? [] : read.filter(r => r.labelled);
  return { budget: named.length === 1 ? named[0].budget : null, currency: named.length === 1 ? named[0].said : currency, others: true };
}
function readAmount(text: string, amount: RegExpExecArray, currency?: CurrencyCode) {
  const [whole, mark, digits] = amount,
    // After a comma the next word starts something new: "$7,000, flights $2,100".
    ended = /[.,]$/.test(digits),
    suffix = ended ? "" : (amount[3] ?? ""),
    before = text.slice(0, amount.index),
    after = text.slice(amount.index + (ended ? whole.indexOf(digits) + digits.length - 1 : whole.length));
  const code = /^(?:USD|EUR|GBP|JPY|NPR|INR|CAD|AUD)$/i.test(suffix) ? (suffix.toUpperCase() as CurrencyCode) : undefined,
    said = code ?? currency ?? symbols[mark];
  // An amount for one cost, or one that leaves flights out, is not the budget for the whole trip.
  const cost = String.raw`(?:flights?|airfare|tickets?|hotels?|lodging|airbnb|rent\w*|food|meals|deposit)`,
    onlyPart = new RegExp(String.raw`^\s*(?:\p{L}+\s+)?(?:${cost}|saved|spent|paid|left)\b`, "iu").test(code ? after : `${suffix}${after}`),
    leavesOut = new RegExp(
      String.raw`\b(?:exclud\w*|without|before|plus|minus|not (?:including|counting)|on top of)\b[^.]{0,20}\b${cost}\b|\b${cost}\b[^.]{0,12}\b(?:excluded|separate\w*|extra|not included)\b`,
      "iu",
    ).test(text);
  const plain = digits.replace(/[.,]+$/, "");
  const clear = /^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(plain);
  const thousand = /^k$/i.test(suffix);
  const odd =
    /^[-–]/.test(suffix) || /^(?:lakhs?|crores?|m|mn|million|grand|thousand|hundred|per|each|pp|a|an|daily|nightly)$/i.test(suffix);
  const rate =
    /^\s*(?:[-–/]|to\s*[$€£¥₹\d]|or\s*[$€£¥₹\d]|per\b|each\b|a\s+(?:day|night|week|person|head)|an?\s+adult|pp\b|apiece|daily|nightly|for\s+(?:the\s+)?(?:flights?|hotels?|lodging|food))/i.test(
      after,
    );
  const other =
    /(?:hotels?|flights?|airfare|tickets?|lodging|airbnb|rent\w*|food|deposit|saved|spent|paid|\d\s*(?:to|or|-|–))\W+(?:\w+\W+){0,2}$/i.test(
      before,
    );
  const labelled = /^(?:budget|total)$/i.test(suffix) || /\b(?:budget|total)(?:\s+(?:is|of))?\W*$/i.test(before);
  if (!clear || odd || rate || onlyPart || leavesOut || (other && !labelled)) return { budget: null, said, labelled };
  return { budget: Number(plain.replaceAll(",", "")) * (thousand ? 1000 : 1), said, labelled };
}

/** Something the person wrote that did not become an answer. The next screen says so. */
export interface Unread {
  section: "where" | "when" | "who" | "budget";
  text: string;
}
const months =
  "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";
const seasonOf = (month: string): Season => {
  const m = "janfebmaraprmayjunjulaugsepoctnovdec".indexOf(month.slice(0, 3).toLowerCase()) / 3;
  return m >= 2 && m <= 4 ? "spring" : m >= 5 && m <= 7 ? "summer" : m >= 8 && m <= 10 ? "fall" : "winter";
};
/** Family words with no clear number. Guessing here would misprice the whole trip. */
const relatives =
  /\b(?:twins?|triplets|grand\p{L}+|parents?|mom|mum|dad|mother|father|sons?|daughters?|brothers?|sisters?|teens?|teenagers?|toddlers?|in-laws?)\b/iu;

export function readTrip(text: string, countryNames: string[]): { draft: TripDraft; found: (keyof TripDraft)[]; unread: Unread[] } {
  const unread: Unread[] = [];
  const draft: TripDraft = { ...emptyDraft, party: { ...emptyDraft.party } };
  const found: (keyof TripDraft)[] = [];
  const get = (pattern: string) => new RegExp(pattern, "iu").exec(text);

  // Runs until a word that starts something else.
  const city = String.raw`\s+([\p{L}][\p{L} .'-]{1,40}?)(?=\s*(?:,|\.|;|$|\b(?:${months}|to|with|for|on|in|under|budget|next|this|leaving)\b|\d))`,
    place = (m: RegExpExecArray | null) => (m && !notPlaces.test(m[1].trim()) ? m : null);
  const leaving =
    place(get(String.raw`\b(?:flying|leaving|departing|traveling|travelling|coming|starting)?\s*from${city}`)) ??
    // "leaving dallas", but not "leaving in May" or "leaving after work".
    place(
      get(
        String.raw`\b(?:leaving|departing)(?!\s+(?:from|in|on|at|after|before|around|for|as|by|to|with|when|whenever|soon|tomorrow|tonight|sometime|any|work|the|a|an)\b)${city}`,
      ),
    );
  if (leaving) {
    draft.origin = title(leaving[1].trim());
    found.push("origin");
  }
  if (!leaving && /\bfrom\s+\p{L}/iu.test(text)) unread.push({ section: "where", text: "where you’re leaving from" });
  // Do not mistake the departure city for the destination.
  const rest = leaving ? text.replace(leaving[0], " ") : text;
  const at = (name: string) =>
    rest.search(new RegExp(String.raw`(?<!\p{L})(?<!\bnew )${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?!\p{L})`, "iu"));
  const stops = Object.keys(cities)
    .map(c => ({ c, i: at(c) }))
    .filter(x => x.i >= 0)
    .sort((a, b) => a.i - b.i);
  const named = countryNames.filter(c => at(c) >= 0);
  const places = new Set([...named.filter(c => !named.some(o => o !== c && o.includes(c))), ...stops.map(s => cities[s.c])]);
  if (places.size === 1) {
    [draft.country] = places;
    found.push("country");
  }
  if (places.size !== 1) unread.push({ section: "where", text: places.size ? "which country you mean" : "where you’re going" });
  draft.places = stops
    .filter(s => cities[s.c] === draft.country)
    .slice(0, 3)
    .map(s => title(s.c));

  const days = readDays(text);
  if (days) {
    draft.days = days;
    found.push("days");
  }
  const month = get(String.raw`\b(?!this\s+may\b)(?:in|during|this|next|early|late|mid)[\s-]+(?:early\s+|late\s+|mid[\s-]+)?(${months})\b`);
  if (month) {
    draft.season = seasonOf(month[1]);
    found.push("season");
  }
  if (get(String.raw`\b(?:${months})\.?\s+\d{1,2}\b|\b\d{1,2}(?:st|nd|rd|th)?\s+(?:of\s+)?(?:${months})\b|\b\d{1,2}/\d{1,2}\b`))
    unread.push({ section: "when", text: "your exact dates" });
  else if (!month && get(String.raw`\b(?:spring|summer|fall|autumn|winter|christmas|easter|thanksgiving)\b`))
    unread.push({ section: "when", text: "the time of year" });
  const count = (pattern: string) => {
    const m = get(String.raw`\b${num}\s+(?:\p{L}+\s+)?(?:${pattern})\b`);
    return m ? value(m[1]) : 0;
  };
  const adults = count("adults?|grown-?ups?");
  // "2 adults and a 5 year old" names one child and the age. "A 5 and a 7 year old" doesn't say enough, so the form asks.
  const aged = [...text.matchAll(/\b(?:a|an|one)\s+(\d{1,2})[\s-]*(?:yr|year)s?[\s-]*old\b/gi)].map(m => Number(m[1])),
    clearAges =
      !!adults && aged.length > 0 && aged.every(a => a < 18) && !/\d{1,2}\s*(?:,|and|&)\s*(?:an?\s+)?\d{1,2}[\s-]*(?:yr|year)/i.test(text),
    listed = count("children|child|kids?"),
    children = listed || (clearAges ? aged.filter(a => a >= 2).length : 0),
    infants = count("infants?|bab(?:y|ies)") || (clearAges && !listed ? aged.filter(a => a < 2).length : 0);
  const group = get(String.raw`\bfamily of ${num}\b`),
    others = count("people|friends|travell?ers"),
    couple = get(String.raw`\bcouple\b|\bmy (?:wife|husband|partner)\b`);
  const joining = get(String.raw`\bwith\s+(?:my\s+|some\s+)?${num}\s+(?:\p{L}+\s+)?friends\b`);
  const party = text.replace(/\b(?:no|without(?:\s+the)?)\s+(?:kids?|children)\b/gi, " ");
  const unsure =
    !group &&
    (relatives.test(text) ||
      (!children && !infants && /\b(?:kids?|children|child|bab(?:y|ies)|family|(?:yr|year)s?[\s-]olds?)\b/i.test(party)) ||
      (!!adults && !!others));
  const plusMe = others && (joining || get(String.raw`\b(?:me|myself|I)\b[^.]{0,12}\b(?:and|with|plus)\b[^.]{0,20}\bfriends?\b`)) ? 1 : 0;
  if (unsure) {
    unread.push({ section: "who", text: "who’s going" });
    draft.partyUnclear = true;
    if (adults) draft.party = { ...draft.party, adults };
  } else if (group) {
    const n = value(group[1]),
      kids = children + infants || Math.max(0, n - 2);
    if (kids < n) {
      const young = children || infants ? children : kids;
      draft.party = { ...draft.party, adults: n - kids, children: young, infants, childAges: Array(young).fill(null) };
      found.push("party");
    }
  } else if (adults || children || infants || others || couple || get(String.raw`\bsolo\b|\bjust me\b`)) {
    draft.party = {
      ...draft.party,
      adults: adults || (couple ? 2 : others + plusMe || 1),
      children,
      infants,
      childAges: Array(children).fill(null),
    };
    found.push("party");
    // Nobody was mentioned, or only in words like "my crew". One adult is a guess, so the form asks.
  } else draft.partyUnclear = true;
  const price = readBudget(text);
  if (price.currency) draft.currency = price.currency;
  if (price.budget) {
    draft.budget = price.budget;
    found.push("budget");
  }
  if (price.others) unread.push({ section: "budget", text: price.budget ? "the other prices" : "your total budget" });
  // "two children aged 4 and 7". Used only when there is one age for each child.
  const ages = /\bage[ds]?\s+(\d{1,2}(?:\s*(?:,|and|&)\s*\d{1,2})*)(?!\s*(?:[-–]?\s*(?:day|night|week|wk)|\d))/i
    .exec(text)?.[1]
    .match(/\d+/g)
    ?.map(Number);
  if (ages?.length === draft.party.children && ages.every(a => a < 18)) draft.party.childAges = ages;
  else if (!listed && clearAges && draft.party.children) draft.party.childAges = aged.filter(a => a >= 2);
  return { draft, found, unread };
}
