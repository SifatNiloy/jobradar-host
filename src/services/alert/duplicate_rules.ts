/**
 * Recognises a job that was already alerted even when another site words it differently, e.g.
 * "Winrock International" and "Winrock International - SHOTORKO", or a repost by an aggregator.
 */

const AGGREGATOR = /^(?:next ?jobz|bdjobs(?:\.com)?|jobs? ?circular|bd ?jobs? ?circular|tech enterprise|facebook job post)$/i;
// Words that do not distinguish one employer from another
const COMPANY_FILLER =
  /\b(?:ltd|limited|plc|inc|llc|llp|gmbh|pvt|private|company|co|corp|corporation|group|bangladesh|bd|the|a|an|reputed|of|and)\b/g;

const words = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();

function titleKey(title: string): string {
  const withoutTags = (title || "")
    .replace(/\bref\s*[#:.]?\s*\d+/gi, " ")
    .replace(/[([]\s*[fmdwx](?:\s*\/\s*[fmdwx])+\s*[)\]]/gi, " "); // (f/m/d)
  return words(withoutTags).replace(/ /g, "");
}

function companyWords(company: string): string[] {
  return words(company || "").replace(COMPANY_FILLER, " ").split(" ").filter(Boolean);
}

interface Employer {
  words: string[];
  aggregator: boolean;
}

function sameEmployer(a: Employer, b: Employer): boolean {
  if (a.aggregator || b.aggregator) return true;
  if (a.words.length === 0 || b.words.length === 0) return a.words.length === b.words.length;
  const [short, long] = a.words.length <= b.words.length ? [a.words, b.words] : [b.words, a.words];
  // One name contains the other, or both start with the same two words
  return short.every((w) => long.includes(w)) || (short.length > 1 && short[0] === long[0] && short[1] === long[1]);
}

export class SeenJobs {
  private byTitle = new Map<string, Employer[]>();

  add(company: string, title: string): void {
    const key = titleKey(title);
    if (!key) return;
    const employer = { words: companyWords(company), aggregator: AGGREGATOR.test((company || "").trim()) };
    this.byTitle.set(key, [...(this.byTitle.get(key) || []), employer]);
  }

  has(company: string, title: string): boolean {
    const employers = this.byTitle.get(titleKey(title));
    if (!employers) return false;
    const candidate = { words: companyWords(company), aggregator: AGGREGATOR.test((company || "").trim()) };
    return employers.some((e) => sameEmployer(e, candidate));
  }
}
