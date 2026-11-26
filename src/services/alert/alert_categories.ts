/**
 * Personalized alert categories. Every job that reaches Telegram belongs to exactly one.
 * Jobs that fit none of them are dropped from the alert (they still appear on the web dashboard).
 */

export type AlertCategoryId =
  | "ai_ml"
  | "software_it"
  | "data_analytics"
  | "cyber_infra"
  | "mto_trainee"
  | "banking"
  | "teaching"
  | "revenue_growth"
  | "trade_commerce"
  | "remote_gig"
  | "europe_study"
  | "open_background";

export interface AlertCategoryMeta {
  id: AlertCategoryId;
  label: string;
  emoji: string;
}

/** Display order in Telegram messages (within the Bangladesh and the Remote & Worldwide groups). */
export const ALERT_CATEGORIES: AlertCategoryMeta[] = [
  { id: "ai_ml", label: "AI / ML / Data Science", emoji: "🤖" },
  { id: "software_it", label: "Software & IT", emoji: "💻" },
  { id: "cyber_infra", label: "Cybersecurity, SOC & Enterprise IT", emoji: "🛡️" },
  { id: "data_analytics", label: "Data & Analytics", emoji: "📊" },
  { id: "mto_trainee", label: "MNC & Bank MTO / Graduate Programs", emoji: "🎓" },
  { id: "banking", label: "Bank Jobs", emoji: "🏦" },
  { id: "teaching", label: "Teaching (Math / Physics / ICT)", emoji: "📚" },
  { id: "revenue_growth", label: "Revenue Skills: Paid Ads, SEO/GEO & B2B Sales", emoji: "📈" },
  { id: "trade_commerce", label: "Export Trade & Physical Commerce", emoji: "🚢" },
  { id: "remote_gig", label: "AI STEM & Bangla Evaluation / Annotation Gigs", emoji: "🧪" },
  { id: "europe_study", label: "Salaried PhD & Funded Master's in Europe", emoji: "🇪🇺" },
  { id: "open_background", label: "Open to Any Background", emoji: "🧭" },
];

export function getCategoryMeta(id: AlertCategoryId): AlertCategoryMeta {
  return ALERT_CATEGORIES.find((c) => c.id === id) || ALERT_CATEGORIES[0];
}

export interface ClassifiableJob {
  title: string;
  company: string;
  description?: string | null;
  location?: string | null;
  country?: string | null;
  sourceName?: string | null;
  sourceUrl?: string | null;
}

/** True for categories whose jobs are located abroad by design (relocation, not remote work). */
export function isRelocationCategory(id: AlertCategoryId): boolean {
  return id === "europe_study";
}

export interface CategoryDecision {
  category: AlertCategoryId | null;
  /** Why the job was rejected (when category is null and a rule fired). */
  rejection?: string;
}

// ─── Matchers ────────────────────────────────────────────────────────────────

const REMOTE_GIG_TITLE =
  /annotat|label(?:l)?(?:er|ing)\b|ai trainer|ai tutor|ai training|model trainer|\brater\b|evaluator|evaluation (?:specialist|analyst|expert|associate)|\bgrader\b|llm (?:evaluat|review|train)|(?:bengali|bangla) (?:content|data|ai|prompt|quality|editor|evaluat|specialist)|\brlhf\b|transcri|search quality|content moderat|\bmoderator\b|data collection|speech data|voice (?:data|recording|actor)|(?:bengali|bangla) (?:language|speaker|linguist|expert|translator|writer|annotator|reviewer)|linguist|translator|translation|localization|prompt writer|ai writer|subject matter expert|\bsme\b|expert (?:reviewer|contributor)|(?:physics|math(?:ematics)?|stem|coding|python|computer science) (?:expert|specialist|tutor|reviewer)|online tutor|remote tutor|micro ?task|crowd ?work/i;

const REMOTE_GIG_PLATFORM =
  /dataannotation|outlier\.ai|outlier ai|mindrift|alignerr|remotasks|scale ai|scale\.com|toloka|\bappen\b|telus (?:international|digital)|oneforma|clickworker|prolific|welocalize|\blxt\b|\brws\b|defined\.ai|surge ?ai|invisible tech|micro1|mercor|turing\.com|handshake ai|lionbridge|translated\.com/i;

// Language-specific gigs the candidate cannot do (only Bengali and English apply)
const OTHER_LANGUAGE_GIG =
  /\b(?:japanese|korean|chinese|mandarin|cantonese|german|french|spanish|portuguese|italian|dutch|russian|arabic|turkish|hindi|urdu|tamil|telugu|marathi|gujarati|punjabi|nepali|sinhala|thai|vietnamese|indonesian|malay|tagalog|filipino|swahili|polish|ukrainian|romanian|greek|hebrew|persian|farsi|swedish|norwegian|danish|finnish|czech|hungarian)\b/i;

// AI-training "expert" gigs in fields outside the candidate's Physics / Math / CS background
const OTHER_DOMAIN_EXPERT =
  /\b(?:finance|financial|accounting|legal|law|medical|medicine|nursing|healthcare|clinical|chemistry|biology|pharma(?:cy|ceutical)?|doctor|dentist|psychology|economics|marketing|history|philosophy)\s+(?:expert|specialist|trainer|tutor|reviewer|writer|annotator)\b/i;

// ── Europe: salaried PhD positions & fully-funded Master's
const EUROPE_STUDY_TITLE =
  /\bph\.?\s?d\b|doctoral|doctorate|pre-?doctoral|promotionsstelle|wissenschaftliche[rn]?\s+mitarbeiter|early[- ]stage researcher|\besr\b|first stage researcher|studentship|erasmus mundus|\bdaad\b|fully[- ]funded (?:master|msc|m\.sc|scholarship)|master'?s? (?:scholarship|fellowship)|scholarships? for (?:master|msc)|funded master|joint master/i;
const POSTDOC = /post-?doc|postdoctoral|post-doctoral|tenure|professor|\bw[123]\b|habilitation/i;
const EUROPE_LOCATION =
  /germany|deutschland|netherlands|holland|belgium|luxembourg|france|switzerland|austria|italy|spain|portugal|ireland|united kingdom|\buk\b|england|scotland|wales|sweden|norway|denmark|finland|iceland|estonia|latvia|lithuania|poland|czech|slovakia|slovenia|croatia|hungary|romania|bulgaria|greece|cyprus|malta|berlin|munich|münchen|hamburg|aachen|karlsruhe|stuttgart|darmstadt|heidelberg|tübingen|tubingen|dresden|bonn|freiburg|delft|amsterdam|eindhoven|leiden|utrecht|groningen|twente|zurich|zürich|lausanne|geneva|basel|vienna|wien|graz|stockholm|uppsala|lund|gothenburg|linköping|copenhagen|aarhus|odense|oslo|trondheim|bergen|helsinki|espoo|tampere|leuven|ghent|paris|grenoble|barcelona|madrid|milan|rome|turin|lisbon|porto|dublin|edinburgh|glasgow|oxford|london|manchester|tallinn|tartu|warsaw|prague|europe|european|euraxess|erasmus|\bdaad\b/i;
// Fields that fit an M.Sc. Computer Science + B.Sc. Physics profile
const EUROPE_STUDY_FIELD =
  /computer|informatic|\bai\b|artificial intelligence|machine learning|deep learning|data science|data-driven|\bnlp\b|natural language|language model|\bllm|computer vision|robotic|physics|quantum|mathemat|statistic|software|cyber ?security|information security|computer security|\bhpc\b|high[- ]performance comput|computational|signal processing|information (?:technology|systems|science|retrieval)|algorithms?\b|photonic|semiconductor|electrical engineering|autonomous systems|neural/i;

// ── Revenue skills: paid ads, SEO / GEO (generative-engine optimisation) and B2B / tech sales
const REVENUE_TITLE =
  /paid (?:ads|media|social|search|marketing)|\bppc\b|\bsem\b|google ads|meta ads|facebook ads|performance market|media buy|digital market|growth (?:market|hack|lead|manager|associate|specialist)|\bseo\b|search engine optim|\bgeo\b|generative engine|answer engine|\baeo\b|ai search|b2b|business development|\bbdr\b|\bsdr\b|sales development|account executive|inside sales|corporate sales|enterprise sales|saas sales|tech(?:nical)? sales|sales engineer|pre-?sales|solutions? consultant|partnerships?|key account|lead generation|demand generation|revenue (?:operations|ops)|revops|marketing automation|email marketing|content marketing|social media market|software sales|it sales|digital sales|e-?commerce market|amazon ppc/i;
// B2C field / retail / tele sales are not "revenue skills" roles for this alert
const NON_B2B_SALES =
  /retail|showroom|field sales|territory|\btso\b|\bdso\b|direct sales|door to door|counter sales|tele ?sales|telemarket|sales (?:man|boy|girl|representative \(field)|dealer|distributor|card sales|recovery|collection|medical promotion|insurance agent|admission/i;

// ── Export trade & physical commerce (goods, sourcing, supply chain, e-commerce operations)
const TRADE_TITLE =
  /export|import|\bexim\b|commercial (?:executive|officer|assistant|manager|associate)|international (?:trade|business|sales|marketing)|foreign trade|trade (?:operations|finance|executive|officer|specialist|associate)|sourcing|procurement|purchase (?:executive|officer)|supply chain|\bscm\b|logistics|shipping|freight|customs|merchandis|buying house|e-?commerce (?:operations|executive|specialist|manager|associate|officer)|amazon (?:seller|account|fba|virtual assistant|\bva\b|store)|marketplace (?:executive|specialist|operations|manager)|shopify|product listing|catalog(?:ue)? (?:executive|specialist)|inventory (?:executive|officer|analyst|controller)|business operations|operations executive|trade compliance|l\/c|letter of credit/i;

const TEACHING_TITLE =
  /\b(teachers?|teaching|lecturer|instructor|tutor|educator|faculty|demonstrator|academic coordinator)\b|শিক্ষক|শিক্ষিকা|প্রভাষক|প্রশিক্ষক/i;

// "Instructor" / "Tutor" / "Educator" are also used for driving, safety, fitness or vocational trainers,
// so those titles only count as teaching when a Math / Physics / ICT subject is named
const CLASSROOM_TEACHER_TITLE = /\b(teachers?|teaching|lecturer)\b|শিক্ষক|শিক্ষিকা|প্রভাষক/i;

// Subjects the candidate can teach (B.Sc. Physics + M.Sc. Computer Science)
const TEACHING_RELEVANT_SUBJECT =
  /math|physics|\bict\b|computer|programming|coding|robotics|\bstem\b|science|\bcse\b|information technology|গণিত|পদার্থ|বিজ্ঞান|আইসিটি|কম্পিউটার|তথ্য ও যোগাযোগ/i;

// "Social science" etc. contain the word "science" but are not teachable subjects for the candidate
const NON_STEM_SCIENCE = /(?:social|political|library|health|food|environmental|veterinary|animal|earth|sports|home|domestic|military|islamic) science/gi;

const TEACHING_OTHER_SUBJECT =
  /english|bangla|bengali|arabic|islam|quran|qur'an|hadith|history|geography|biology|chemistry|botany|zoology|accounting|accounts|economics|business|commerce|finance|\bart\b|drawing|music|dance|physical education|\bpe\b|swimming|sports|yoga|karate|martial|fitness|religion|hindi|urdu|french|chinese|japanese|korean|german|ielts|toefl|\besl\b|spoken|social science|civics|home economics|agriculture|\blaw\b|medicine|nursing|pharmacy|psychology|sociology|marketing|management|special (?:&|and )?inclusive|special education|kindergarten|nursery|montessori|play ?group|pre-?play|early (?:years|childhood)|pre-?primary|pre-?school|\bkg\b|road safety|driving|quran|ইংরেজি|বাংলা|আরবি|ইসলাম|রসায়ন|জীববিজ্ঞান|হিসাববিজ্ঞান|অর্থনীতি|কুরআন/i;

const MTO_TITLE =
  /management trainee|\bmto\b|graduate trainee|trainee officer|probationary officer|young professional|graduate (?:program|programme|development|scheme)|international graduate|leadership (?:development )?program|leadership trainee|future leaders?|next business leader|\bnbl\b|\buflp\b|management development (?:program|programme)|\bmdp\b|executive trainee|trainee executive|management associate|associate trainee|trainee analyst|\bgtp\b|\bmt\b(?: program| programme)/i;

const CYBER_INFRA_TITLE =
  /cyber|information security|info ?sec|\bit security|security (?:analyst|engineer|architect|specialist|operations|consultant|researcher|administrator|auditor)|\bsoc\b|security operations|\bsiem\b|penetration|pen[\s-]?test|\bvapt\b|ethical hack|appsec|application security|devsecops|\bgrc\b|governance,? risk|risk (?:and|&) compliance|\bit compliance|technology (?:risk|compliance)|\bit risk|\bit audit|information systems audit|iso ?27001|pci[\s-]?dss|threat (?:intel|hunt|analyst)|incident response|vulnerability|\biam\b|identity (?:and|&) access|network (?:engineer|administrator|admin|support|security|operations|specialist)|system(?:s)? (?:administrator|admin|engineer)|sysadmin|infrastructure|\bnoc\b|network operations|data cent(?:er|re)|cloud (?:engineer|support|administrator|operations|security|architect)|database administrator|\bdba\b|ai security|ai safety|red team|blue team|forensic|fraud (?:analyst|detection|monitoring)|enterprise it\b|\bit operations|help ?desk|service desk|desktop support|technical support|\bit support/i;

const AI_ML_TITLE =
  /\bai\b|a\.i\.|artificial intelligence|machine learning|\bml\b|deep learning|\bllms?\b|large language|generative|gen ?ai|\bnlp\b|natural language|computer vision|data scien|prompt engineer|mlops|research scientist|applied scientist|ai research|\brag\b|chatbot|conversational ai|ai\/ml|ml\/ai|neural|reinforcement learning/i;

const DATA_ANALYTICS_TITLE =
  /data analy|analytics|business analy|\bbi\b|business intelligence|power ?bi|tableau|\bmis\b|reporting (?:analyst|executive|officer|specialist)|insights?\b|research analyst|statistic|quantitative|data engineer|\betl\b|data warehouse|sql developer|database (?:engineer|developer|officer)|product analyst|operations analyst|risk analyst|data (?:officer|executive|specialist|associate|management|steward|governance)|monitoring (?:and|&) evaluation|\bm&e\b|\bmeal\b|research associate|research assistant/i;

const FINANCE_ANALYST = /(?:financial|credit|investment|equity|tax|accounts?|treasury|audit) analyst/i;

const SOFTWARE_IT_TITLE =
  /software|developer|programmer|full[\s-]?stack|front[\s-]?end|back[\s-]?end|\bweb\b|mobile app|android|\bios\b|flutter|\breact\b|node\.?js|python|\bjava\b|javascript|typescript|golang|\bphp\b|laravel|django|fastapi|\.net\b|devops|\bsre\b|site reliability|\bsqa\b|qa (?:engineer|automation|analyst|tester)|test(?:ing)? engineer|software tester|automation engineer|quality assurance engineer|software quality|\berp\b|odoo|\bsap\b|implementation (?:engineer|specialist|consultant)|solutions? (?:engineer|architect)|application support|support engineer|tech(?:nical)? writer|game developer|unity developer|blockchain|embedded software|firmware|ui\/ux|ux (?:designer|engineer)|product engineer|\bsde\b|\bswe\b|ict officer|\bit (?:officer|executive|specialist|associate|engineer|assistant|coordinator)|platform engineer|api (?:engineer|developer)|integration engineer|systems analyst|technical (?:specialist|associate|consultant)|programming|coder/i;

// Case-sensitive: the word "IT" / "ICT" in titles such as "Officer, IT" or "Executive - ICT"
const IT_ACRONYM = /\bI(?:C)?T\b/;

const TECH_DESCRIPTION_TERMS =
  /software|programming|python|java\b|javascript|typescript|sql|api|cloud|linux|network|database|code|coding|devops|docker|server|application development/gi;

const BANK_EMPLOYER =
  /\bbank\b|\bbanking\b|finance (?:plc|limited|ltd)|financial institution|\bleasing\b|investment corporation|\bnbfi\b|\bidlc\b|\bipdc\b|lankabangla|delta brac housing|\bdbh\b|bankers'? selection|house building finance|ব্যাংক/i;

const NON_FINANCIAL_BANK = /blood bank|food bank|eye bank|milk bank|power ?bank|question bank|bank asia tower/i;

export const ANY_BACKGROUND_SIGNAL =
  /any discipline|any disciplines|any background|any subject|any department|any field|any major|any stream|all disciplines|all backgrounds|from any (?:discipline|background|subject|department|field)|in any (?:discipline|subject|field)|graduates? (?:of|from|in) any|bachelor'?s?(?: degree)? (?:in|from) any|master'?s?(?: degree)? (?:in|from) any|no (?:prior )?experience (?:is )?(?:required|needed|necessary)|freshers?(?:\s+\S+){0,6}\s+(?:can apply|are welcome|welcome|encouraged|may apply|are eligible)|fresh graduates? (?:can|may|are)|যেকোনো বিষয়|যে কোন বিষয়|যেকোন বিষয়|যে কোনো বিষয়|যেকোনো বিভাগ|অভিজ্ঞতা ছাড়া|অভিজ্ঞতার প্রয়োজন নেই|ফ্রেশার/i;

/**
 * Roles that need a different professional qualification (medicine, law, accounting,
 * civil/mechanical engineering...) or are manual / vocational trades.
 */
const HARD_EXCLUDED_ROLE =
  /nurse|nursing|\bdoctors?\b|physician|medical officer|\brmo\b|surgeon|dentist|dental|pharmacist|pharmacy|paramedic|lab technologist|medical technologist|radiograph|radiolog|physiotherap|midwi|caregiver|\bdriver\b|chauffeur|security guard|\bguard\b|security supervisor|safety officer|security (?:&|and) safety|chief security|\bcook\b|\bchef\b|waiter|cleaner|housekeep|electrician|plumber|mechanic|welder|lathe|machine operator|civil engineer|mechanical engineer|electrical engineer|electrical (?:&|and) electronic|chemical engineer|structural engineer|petroleum|mining engineer|marine engineer|textile (?:engineer|technologist)|garments? (?:worker|operator|technician)|knit|dyeing|pattern master|interior designer|lawyer|advocate|legal (?:adviser|advisor|officer|counsel|associate)|accountant|accounts (?:officer|executive|assistant|manager)|chartered accountant|\bacca\b|\bcma\b|company secretary|veterinar|agronomist|medical promotion|\bmpo\b|medical representative|beautician|salon|spa therapist|\bimam\b|muazzin|hafez|khatib|tea garden|\bpeon\b|office assistant|office support|messenger|sweeper|store ?keeper|অফিস সহায়ক|অফিস সহকারী|নিরাপত্তা প্রহরী|গাড়ি চালক|গাড়িচালক|ড্রাইভার|পিয়ন|ঝাড়ুদার|বাবুর্চি|আয়া|দারোয়ান|নার্স|ডাক্তার|হিসাবরক্ষক|delivery (?:man|rider|boy)|\brider\b|construction (?:expert|supervisor|manager)|site engineer|quantity surveyor|audio engineer|sound engineer|recording engineer|acoustic|hardware engineer|field service engineer|cad operator|autocad|sewing|cutting master|production (?:officer|supervisor|manager|executive)|quality control|\bqc\b|lab assistant|patholog|dietitian|nutritionist|optometr|surveyor|nanny|babysitter|housemaid|gardener|carpenter|\bmason\b/i;

/** Government posts (other than state-owned banks) are out of scope for the alert. */
const GOVERNMENT_POST =
  /\bbcs\b|\bcadre\b|ministry|directorate|\bgovt\.?\b|government|\bntrca\b|public service commission|\bpolice\b|\barmy\b|\bnavy\b|air force|\bbgb\b|city corporation|pourashava|zila parishad|union parishad|deputy commissioner|divisional commissioner|\bdc office\b|সরকারি|মন্ত্রণালয়|অধিদপ্তর|পরিদপ্তর|কমিশনারের কার্যালয়|জেলা প্রশাসক|উপজেলা নির্বাহী|সিটি কর্পোরেশন|পৌরসভা|জেলা পরিষদ|ইউনিয়ন পরিষদ/i;

// Internships outside tech are aimed at current students
const INTERN_TITLE = /\bintern\b|\binternship\b|ইন্টার্ন/i;

function textOf(job: ClassifiableJob): string {
  return `${job.title} ${job.description || ""}`;
}

export function isBankEmployer(company: string, title = ""): boolean {
  const text = `${company} ${title}`;
  return BANK_EMPLOYER.test(text) && !NON_FINANCIAL_BANK.test(text);
}

export function hasAnyBackgroundSignal(text: string): boolean {
  return ANY_BACKGROUND_SIGNAL.test(text);
}

// School types and language-skill phrases are not subjects ("English medium school", "fluent in English")
const SCHOOL_TYPE_PHRASES =
  /(?:english|bangla|bengali) (?:medium|version)|english[- ]speaking|fluent (?:in )?english|english (?:proficiency|communication|language skills?|skills?)|ইংলিশ ভার্সন|ইংরেজি মাধ্যম|বাংলা মাধ্যম/gi;

const OTHER_SUBJECT_WORDS =
  "english|bangla|bengali|arabic|islamic studies|islam|quran|history|geography|biology|chemistry|botany|zoology|accounting|economics|business studies|commerce|finance|art|drawing|music|dance|physical education|religion|hindi|urdu|french|social science|civics|home economics|agriculture|psychology|sociology";

// Explicit subject statements inside a description: "English teacher", "teacher for Chemistry", "Subject: Biology"
const OTHER_SUBJECT_PHRASE = new RegExp(
  `\\b(?:${OTHER_SUBJECT_WORDS})\\s+(?:teachers?|lecturers?|instructors?|tutors?|teaching)\\b` +
    `|\\b(?:teachers?|lecturers?|instructors?|tutors?)\\s+(?:for|of|in)\\s+(?:the\\s+)?(?:${OTHER_SUBJECT_WORDS})\\b` +
    `|\\bsubjects?\\s*[:-]?\\s*(?:${OTHER_SUBJECT_WORDS})\\b` +
    `|(?:ইংরেজি|বাংলা|আরবি|ইসলাম|রসায়ন|জীববিজ্ঞান|হিসাববিজ্ঞান|অর্থনীতি)\\s*(?:বিষয়ে|বিষয়ের)?\\s*শিক্ষক`,
  "i"
);

function teachingDecision(job: ClassifiableJob): CategoryDecision {
  const rawTitle = job.title.replace(SCHOOL_TYPE_PHRASES, " ");
  const rawDesc = (job.description || "").replace(SCHOOL_TYPE_PHRASES, " ");
  const title = rawTitle.replace(NON_STEM_SCIENCE, " ");
  const desc = rawDesc.replace(NON_STEM_SCIENCE, " ");

  const isRelevant = (text: string) => TEACHING_RELEVANT_SUBJECT.test(text) || IT_ACRONYM.test(text);
  const otherSubject = { category: null, rejection: "Teaching post for a subject outside Math / Physics / ICT" };

  if (isRelevant(title)) return { category: "teaching" };
  if (TEACHING_OTHER_SUBJECT.test(rawTitle)) return otherSubject;
  // Generic title ("Assistant Teacher", "Lecturer"): look at the description
  if (isRelevant(desc)) return { category: "teaching" };
  if (OTHER_SUBJECT_PHRASE.test(rawDesc)) return otherSubject;
  if (!CLASSROOM_TEACHER_TITLE.test(job.title)) {
    return { category: null, rejection: "Instructor / tutor post without a Math / Physics / ICT subject" };
  }
  return { category: "teaching" };
}

/**
 * Assigns the job to one of the candidate's alert categories.
 * @param hint category suggested by the source (e.g. Bdjobs "Bank/NBFI" sweep)
 */
export function classifyAlertCategory(job: ClassifiableJob, hint?: AlertCategoryId): CategoryDecision {
  const title = (job.title || "").trim();
  const company = (job.company || "").trim();
  const sourceText = `${job.sourceName || ""} ${job.sourceUrl || ""} ${company}`;
  const fullText = textOf(job);

  if (HARD_EXCLUDED_ROLE.test(title)) {
    return { category: null, rejection: "Role needs a different professional qualification or trade" };
  }

  const bank = hint === "banking" || isBankEmployer(company, title);
  if (!bank && GOVERNMENT_POST.test(`${title} ${company}`)) {
    return { category: null, rejection: "Government post (only state-owned bank jobs are included)" };
  }

  // 0. Salaried PhD / funded Master's in Europe (only when the post is actually in Europe,
  //    so "Data Scientist (PhD preferred)" in Dhaka is classified normally below)
  const europeHint = hint === "europe_study";
  const studyTitle = EUROPE_STUDY_TITLE.test(title) || (europeHint && /researcher|research (?:assistant|associate|fellow)/i.test(title));
  if (studyTitle && !POSTDOC.test(title)) {
    const locText = `${job.location || ""} ${job.country || ""} ${company} ${job.sourceUrl || ""}`;
    const vagueLocation = !(job.location || "").trim() || /remote|worldwide|anywhere/i.test(job.location || "");
    const inEurope = europeHint || EUROPE_LOCATION.test(locText) || (vagueLocation && EUROPE_LOCATION.test(job.description || ""));
    if (inEurope) {
      if (!EUROPE_STUDY_FIELD.test(`${title} ${job.description || ""}`)) {
        return { category: null, rejection: "PhD / Master's outside CS, AI, Physics or Math" };
      }
      return { category: "europe_study" };
    }
  }

  // 1. Remote AI-training / annotation / language gigs (before AI so "AI Trainer" lands here)
  if (REMOTE_GIG_TITLE.test(title) || (REMOTE_GIG_PLATFORM.test(sourceText) && !SOFTWARE_IT_TITLE.test(title))) {
    if (OTHER_LANGUAGE_GIG.test(title)) {
      return { category: null, rejection: "Language gig for a language other than Bengali / English" };
    }
    if (OTHER_DOMAIN_EXPERT.test(title)) {
      return { category: null, rejection: "Domain-expert gig outside Physics / Math / CS" };
    }
    return { category: "remote_gig" };
  }

  // 2. Teaching (math / physics / ICT only)
  if (TEACHING_TITLE.test(title)) {
    return teachingDecision(job);
  }

  // 3. Management trainee & graduate programs (banks, telcos, MNCs)
  if (MTO_TITLE.test(title)) return { category: "mto_trainee" };

  // 4. Cybersecurity, SOC, compliance & enterprise infrastructure
  if (CYBER_INFRA_TITLE.test(title)) return { category: "cyber_infra" };

  // 5. AI / ML / data science
  if (AI_ML_TITLE.test(title)) return { category: "ai_ml" };

  // 6. Data & analytics (finance-specific analyst roles are handled as bank / open roles below)
  if (DATA_ANALYTICS_TITLE.test(title) && !FINANCE_ANALYST.test(title)) return { category: "data_analytics" };

  // 7. Software & other IT roles named in the title
  if (SOFTWARE_IT_TITLE.test(title) || IT_ACRONYM.test(title)) return { category: "software_it" };

  const isIntern = INTERN_TITLE.test(title);

  // 7b. Revenue skills (paid ads, SEO/GEO, B2B & tech sales) — B2C field/retail sales excluded
  if (REVENUE_TITLE.test(title) && !NON_B2B_SALES.test(title)) {
    return isIntern ? { category: null, rejection: "Non-tech internship" } : { category: "revenue_growth" };
  }

  // 7c. Export trade & physical commerce
  if (TRADE_TITLE.test(title)) {
    return isIntern ? { category: null, rejection: "Non-tech internship" } : { category: "trade_commerce" };
  }

  // 8. Any role at a bank / NBFI (checked before the description fallback so "Credit Officer" stays a bank job)
  if (bank) {
    return isIntern ? { category: null, rejection: "Non-tech internship" } : { category: "banking" };
  }

  // 9. Generic titles whose description is clearly technical
  if (/engineer|specialist|associate|consultant|analyst|executive|officer/i.test(title)) {
    const techTerms = new Set((job.description || "").toLowerCase().match(TECH_DESCRIPTION_TERMS) || []);
    if (techTerms.size >= 3) return { category: "software_it" };
  }

  // 10. Posts that explicitly welcome any academic background
  if (hasAnyBackgroundSignal(fullText)) {
    return isIntern ? { category: null, rejection: "Non-tech internship" } : { category: "open_background" };
  }

  return { category: null, rejection: "Not in any of the candidate's target categories" };
}
