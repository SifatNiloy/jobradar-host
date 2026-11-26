import { normalizeForRules, RuleHit } from "./eligibility_rules";

/**
 * The candidate cannot work outside Dhaka city, so a Bangladesh job is kept only when it can be
 * done from Dhaka or from home. "Anywhere in Bangladesh" is kept: the placement may be in Dhaka.
 */

// Dhaka city neighbourhoods as Bdjobs, LinkedIn and employers write them. Savar, Ashulia, Tongi,
// Gazipur and Narayanganj are deliberately absent: they count as outside Dhaka.
const DHAKA_AREAS = [
  "dhaka", "uttara", "uttar khan", "uttarkhan", "dakshin ?khan", "turag", "abdul?l?a?h ?a?pur", "airport",
  "khilkhet", "nikunja", "kuril", "baridhara", "bas?h?undhara", "bh?atara", "nadda", "kalachandpur", "gulshan",
  "banani", "mohakhali", "niketan", "tejgaon", "nakhalpara", "farm ?gate", "ka[wr]+an ?bazar", "pantha ?path",
  "green road", "dhanmondi", "lalmatia", "mohammadpur", "adabor", "shyamoli", "kallyanpur", "gabtoli",
  "darus ?salam", "mirpur", "pallabi", "rupnagar", "kafrul", "kochukhet", "ibrahimpur", "shewrapara",
  "kazipara", "agargaon", "sher[- ]e[- ]bangla", "cantonment", "dohs", "aftab ?nagar", "banasree", "rampura",
  "badda", "merul", "khilgaon", "malibagh", "mo[gu]h? ?baza+r", "mag ?bazar", "mouchak", "shantinagar",
  "siddhes[hw]+ari", "kakrail", "paltan", "motijheel", "dilkusha", "fakir[a]?pool", "fakirapul", "bijoy ?nagar",
  "segun ?bagicha", "shah ?bagh?", "ramna", "eskaton", "bail[ey]+ road", "new ?market", "elephant road",
  "science lab", "hatirpool", "kathalbagan", "kalabagan", "sukrabad", "asad gate", "jiga ?tola", "ziga ?tola",
  "rayer ?bazar", "azimpur", "lalbagh", "hazaribagh", "chaw?k ?bazar", "bangsal", "bakshi ?bazar", "sutrapur",
  "wari", "gend?aria", "gandaria", "tikatuli", "arambagh", "gulistan", "sadarghat", "jatrabari", "demra",
  "shyampur", "kadamtali", "rayerbag", "sayedabad", "mugda", "basabo", "sabujbag", "goran", "jurain",
  "postogola", "keraniganj", "monipur(?:ipara)?", "matikata", "manikdi", "baunia", "diabari", "ashkona",
  "kawla", "notun bazar", "joar ?sahara", "taltola",
];
const DHAKA_AREA = new RegExp(`\\b(?:${DHAKA_AREAS.join("|")})\\b`);

// Districts and well-known places outside Dhaka city, for locations, titles and requirement text
const OUTSIDE_PLACE = new RegExp(
  "\\b(?:chattogram|chittagong|gazipur|narayan?ganj|savar|ashulia|tongi|dhamrai|rupganj|sonargaon|kaliakair|" +
    "sreepur|bhaluka|narsingdi|manikganj|munshiganj|tangail|kishoreganj|faridpur|gopalganj|madaripur|rajbari|" +
    "shariatpur|cumilla|comilla|brahmanbaria|chandpur|noakhali|feni|lakshmipur|laxmipur|cox'?s ?bazar|ukhi?ya|" +
    "teknaf|rangamati|khagrach?h?ari|bandarban|sitakunda|karnaphuli|sylhet|moulvibazar|habiganj|sunamganj|" +
    "rajshahi|bogura|bogra|pabna|sirajganj|natore|naogaon|chapai ?nawabganj|joypurhat|rangpur|dinajpur|" +
    "kurigram|gaibandha|lalmonirhat|nilphamari|panchagarh|thakurgaon|khulna|jashore|jessore|kushtia|" +
    "satkhira|bagerhat|jhenaidah|magura|narail|chuadanga|meherpur|mongla|bari[sh]+al|patuakhali|pirojpur|" +
    "barguna|bhola|jhalokati|jhalakathi|mymensingh|jamalpur|netrokona|sherpur)\\b|" +
    "চট্টগ্রাম|গাজীপুর|নারায়ণগঞ্জ|সাভার|টঙ্গী|আশুলিয়া|সিলেট|রাজশাহী|খুলনা|বরিশাল|রংপুর|ময়মনসিংহ|কুমিল্লা|বগুড়া|" +
    "যশোর|কক্সবাজার|ফরিদপুর|টাঙ্গাইল|নোয়াখালী|পাবনা|দিনাজপুর"
);

// Location words that say nothing about a place
const NO_PLACE = /\b(?:bangladesh|bd|dhaka division|on[- ]?site|hybrid|full[- ]?time|part[- ]?time)\b|বাংলাদেশ|ঢাকা/g;
const ANYWHERE = /any ?where|all over|across (?:the )?country|nation ?wide|countrywide|সারাদেশ|সারা দেশ/;
const REMOTE_WORDING = /\bremote\b|work(?:ing)? from home|home[- ]?based/;

const REQUIREMENT =
  "\\b(?:willing(?:ness)?|ready|able|eager|must|should|needs?|needed|required?|have to|expected|comfortable)\\b";
// Places that always mean leaving Dhaka
const AWAY = "(?:outside (?:of )?dhaka|different (?:districts|parts|locations)|district level)";
// Travel to any of these leaves Dhaka too; a posting "anywhere" may still be in Dhaka, so it is not listed above
const TRAVEL_SCOPE =
  `(?:${AWAY}|any ?where|all over|across (?:the )?(?:country|bangladesh)|throughout (?:the )?(?:country|bangladesh))`;

// Explicit requirements to be based or travelling outside Dhaka
const REQUIRES_OUTSIDE = [
  new RegExp(`${REQUIREMENT}[^.;]{0,60}?\\b(?:travel|visit)\\w*\\b[^.;]{0,60}?\\b${TRAVEL_SCOPE}`),
  new RegExp(`${REQUIREMENT}[^.;]{0,60}?\\b(?:work|relocat|post|serve|stay|move)\\w*\\b[^.;]{0,60}?\\b${AWAY}`),
  /\b(?:travel|visit|work|post)\w*\b[^.;]{0,40}?\boutside (?:of )?dhaka/,
  /\b(?:job|work(?:ing)?|duty) (?:location|station|place)\s*(?:is|will be|[:\-])\s*outside (?:of )?dhaka/,
  /ঢাকার বাইরে[^।.;]{0,40}(?:কাজ|থাকতে|যেতে)/,
];

const LOCATION_LINE = /\b(?:job location|work(?:ing)? (?:location|station|place)|workplace|place of posting)\s*[:\-]\s*([^.;|]{2,50})/g;

/** The first part of a location field that cannot be reached while living in Dhaka, if any. */
export function findOutsideDhakaPlace(location: string): string | null {
  const normalized = normalizeForRules(location);
  if (ANYWHERE.test(normalized)) return null;

  const parts = normalized
    .replace(/[()[\]]/g, ",")
    .split(/[,;|/&]| - | and /)
    .map((p) => p.replace(NO_PLACE, " ").replace(/\d+/g, " ").replace(/\s+/g, " ").trim())
    .filter((p) => p.length > 1);

  for (const part of parts) {
    if (OUTSIDE_PLACE.test(part)) return part;
    if (!DHAKA_AREA.test(part) && !REMOTE_WORDING.test(part)) return part; // An area we do not know as Dhaka
  }
  return null;
}

export function findOutsideDhakaBlock(job: {
  title: string;
  location?: string | null;
  description?: string | null;
  remoteType?: string | null;
}): RuleHit {
  const hit = (evidence: string): RuleHit => ({ blocked: true, reason: "Needs work outside Dhaka", evidence });
  const title = normalizeForRules(job.title);
  const text = normalizeForRules(job.description || "");

  const remote = job.remoteType === "remote" || REMOTE_WORDING.test(`${title} ${normalizeForRules(job.location || "")}`);
  if (!remote) {
    const place = findOutsideDhakaPlace(job.location || "");
    if (place) return hit(place);
    const inTitle = title.match(OUTSIDE_PLACE);
    if (inTitle) return hit(inTitle[0]);
    for (const m of text.matchAll(LOCATION_LINE)) {
      if (OUTSIDE_PLACE.test(m[1])) return hit(m[0]);
    }
  }

  for (const pattern of REQUIRES_OUTSIDE) {
    const m = text.match(pattern);
    if (!m || /from any/.test(m[0])) continue; // "work from anywhere" is remote freedom
    const before = text.slice(Math.max(0, (m.index ?? 0) - 25), m.index ?? 0);
    if (/\b(?:no|not|never|without)\b|n't/.test(`${before} ${m[0]}`)) continue;
    return hit(m[0]);
  }
  return { blocked: false };
}
