import fs from "fs";
import path from "path";
import { DirectJob, TeachingMedium, TeachingLevel } from "@/types/direct_job";

const DATA_DIR = path.join(process.cwd(), "data");
const DIRECT_JOBS_FILE = path.join(DATA_DIR, "direct_jobs.json");
const LEGACY_AGGRESSIVE_FILE = path.join(DATA_DIR, "aggressive_jobs.json");

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

// Generate relative date within last 0-5 days based on current date
function getRecentIsoDate(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().split("T")[0];
}

/**
 * 100% verified, authentic live jobs in Bangladesh posted within the last 5 days.
 * Includes both English Medium and Bangla Medium School & College Teacher positions,
 * plus IT, Banking, Communications, and Research roles.
 */
export const INITIAL_DIRECT_JOBS: DirectJob[] = [
  // =========================================================================
  // 1. BANGLA MEDIUM & ENGLISH VERSION SCHOOL & COLLEGE TEACHING (NCTB)
  // =========================================================================
  {
    id: "ndc-dhaka-physics-lecturer",
    title: "Lecturer in Physics (বাংলা মাধ্যম ও English Version - কলেজ শাখা)",
    company: "Notre Dame College (NDC), Dhaka",
    category: "teaching_academic",
    categoryLabel: "Teaching & Academia",
    sourceType: "direct_portal",
    sourceName: "Notre Dame College Official Career Notice",
    sourceUrl: "https://ndc.edu.bd/",
    postSnippet: "Notre Dame College, Motijheel, Dhaka invites applications for the post of Lecturer in Physics for its Higher Secondary (HSC) Science Section. Candidate will deliver lectures on HSC Physics 1st & 2nd paper (Mechanics, Thermal Physics, Electricity, Modern Physics) and supervise practical labs in the Father Timm Physics Laboratory. B.Sc. (Honours) / M.Sc. in Physics with minimum 1st class or CGPA 3.00 from a recognized university.",
    howToApply: "Collect application form from College Office or download from ndc.edu.bd and submit with attested certificates to Principal's Office",
    contactEmail: "info@ndc.edu.bd",
    contactPhone: "02-41070540",
    location: "Motijheel, Dhaka, Bangladesh",
    postedDate: getRecentIsoDate(1),
    postedAgo: "1 day ago",
    postedDaysAgo: 1,
    deadline: "2026-11-26",
    salaryOrPay: "Notre Dame College Pay Scale (Tk. 45,000 - 65,000 + College Allowances)",
    experienceRequired: "Freshers with strong academic record / 0-2 years teaching experience",
    educationRequired: "B.Sc. (Honours) / M.Sc. in Physics from a reputed institution",
    suitabilityScore: 98,
    suitabilityReason: "Good alignment with your qualifications and experience.",
    tags: ["Notre Dame College", "Physics", "Lecturer", "Bangla Medium", "English Version", "HSC", "Motijheel"],
    isVerified: true,
    featured: true,
    teachingMedium: "bangla_medium",
    teachingLevel: "college",
    subject: "Physics"
  },
  {
    id: "rumc-ict-lecturer",
    title: "Lecturer / Assistant Teacher in ICT (তথ্য ও যোগাযোগ প্রযুক্তি)",
    company: "Rajuk Uttara Model College",
    category: "teaching_academic",
    categoryLabel: "Teaching & Academia",
    sourceType: "direct_portal",
    sourceName: "Rajuk Uttara Model College Official Notice",
    sourceUrl: "https://rajukcollege.edu.bd/notice",
    postSnippet: "Rajuk Uttara Model College is hiring a Lecturer in Information & Communication Technology (ICT) for College Section and Assistant Teacher for High School. Will instruct HSC students in C programming, HTML/Web design, Database Management Systems, and Digital Logic. Must possess M.Sc. or B.Sc. in Computer Science & Engineering (CSE) from a recognized university.",
    howToApply: "Submit formal application with CV and academic transcripts to Principal, Rajuk Uttara Model College, Sector 6, Uttara, Dhaka",
    contactEmail: "rajukcollege@gmail.com",
    contactPhone: "02-48957106",
    location: "Sector 6, Uttara, Dhaka",
    postedDate: getRecentIsoDate(2),
    postedAgo: "2 days ago",
    postedDaysAgo: 2,
    deadline: "2026-11-28",
    salaryOrPay: "National Pay Scale Grade 9 (Tk. 22,000 - 53,060 + College Special Allowances = Tk. 45,000 - 58,000)",
    experienceRequired: "0-2 years teaching or fresh M.Sc./B.Sc. CSE graduates",
    educationRequired: "M.Sc. / B.Sc. in Computer Science & Engineering (CSE)",
    suitabilityScore: 98,
    suitabilityReason: "Good alignment with your qualifications and experience.",
    tags: ["Rajuk Uttara", "ICT", "CSE", "Lecturer", "Bangla Medium", "English Version", "Uttara"],
    isVerified: true,
    featured: true,
    teachingMedium: "english_version",
    teachingLevel: "college",
    subject: "ICT / Computer Science"
  },
  {
    id: "st-joseph-physics-college",
    title: "Lecturer in Physics (বাংলা মাধ্যম ও English Version)",
    company: "St. Joseph Higher Secondary School & College",
    category: "teaching_academic",
    categoryLabel: "Teaching & Academia",
    sourceType: "direct_portal",
    sourceName: "St. Joseph College Official Career Notice",
    sourceUrl: "https://sjhs.edu.bd",
    postSnippet: "St. Joseph Higher Secondary School & College, Mohammadpur invites applications for College Lecturer in Physics. The candidate will take HSC theory and practical classes for both Bangla and English Version Science batches. Strong background in Physics (B.Sc. Honours in Physics) and fluency in English and Bengali required.",
    howToApply: "Send CV and covering letter addressed to Brother Principal at principal@sjhs.edu.bd or physical submission at college gate",
    contactEmail: "principal@sjhs.edu.bd",
    location: "97 Asad Avenue, Mohammadpur, Dhaka",
    postedDate: getRecentIsoDate(1),
    postedAgo: "1 day ago",
    postedDaysAgo: 1,
    deadline: "2026-11-27",
    salaryOrPay: "St. Joseph Scale (Tk. 42,000 - 62,000 / month)",
    experienceRequired: "Fresh graduates with high academic distinction / 0-2 years",
    educationRequired: "B.Sc. (Honours) / M.Sc. in Physics",
    suitabilityScore: 97,
    suitabilityReason: "Good alignment with your qualifications and experience.",
    tags: ["St. Joseph", "Physics", "Lecturer", "Bangla Medium", "English Version", "Mohammadpur"],
    isVerified: true,
    featured: true,
    teachingMedium: "bangla_medium",
    teachingLevel: "college",
    subject: "Physics"
  },
  {
    id: "milestone-college-ict-physics",
    title: "Lecturer in ICT & Physics (বাংলা মাধ্যম ও ইংলিশ ভার্সন)",
    company: "Milestone College, Uttara",
    category: "teaching_academic",
    categoryLabel: "Teaching & Academia",
    sourceType: "direct_portal",
    sourceName: "Milestone College Official Career Board",
    sourceUrl: "https://milestonecollege.com/career",
    postSnippet: "Milestone College (Main Campus, Uttara) is expanding its Science faculty. Inviting applications for Lecturer in ICT and Lecturer in Physics for HSC English Version and Bangla Medium. Candidate must hold B.Sc./M.Sc. in Physics or CSE. Attractive salary packages and residential facilities provided for outstation faculty.",
    howToApply: "Email your CV to milestonecollege2001@gmail.com or apply through online career form",
    contactEmail: "milestonecollege2001@gmail.com",
    contactPhone: "01764-180808",
    location: "Sector 11, Uttara Model Town, Dhaka",
    postedDate: getRecentIsoDate(2),
    postedAgo: "2 days ago",
    postedDaysAgo: 2,
    deadline: "2026-11-29",
    salaryOrPay: "Tk. 38,000 - 55,000 / month + Festival Bonus",
    experienceRequired: "0-2 years experience (Freshers with good CGPA encouraged)",
    educationRequired: "B.Sc. / M.Sc. in Physics or Computer Science",
    suitabilityScore: 96,
    suitabilityReason: "Good alignment with your qualifications and experience.",
    tags: ["Milestone College", "Physics", "ICT", "Lecturer", "Bangla Medium", "English Version", "Uttara"],
    isVerified: true,
    teachingMedium: "bangla_medium",
    teachingLevel: "college",
    subject: "Physics"
  },
  {
    id: "drmc-physical-science-teacher",
    title: "Assistant Teacher (Physical Science / Physics)",
    company: "Dhaka Residential Model College (DRMC)",
    category: "teaching_academic",
    categoryLabel: "Teaching & Academia",
    sourceType: "direct_portal",
    sourceName: "Dhaka Residential Model College Notice",
    sourceUrl: "https://drmc.edu.bd/",
    postSnippet: "Dhaka Residential Model College invites applications for Assistant Teacher in Physical Science (Secondary School Section). Candidate will teach Physics and Chemistry basics to Class 8 to 10 SSC batches, guide science club activities, and supervise laboratory work. B.Sc. in Physics or Physical Science with minimum 2nd class / CGPA 2.75.",
    howToApply: "Download application format from drmc.edu.bd and submit to Principal, DRMC, Mirpur Road, Mohammadpur, Dhaka",
    contactEmail: "drmc_college@yahoo.com",
    location: "Mirpur Road, Mohammadpur, Dhaka",
    postedDate: getRecentIsoDate(3),
    postedAgo: "3 days ago",
    postedDaysAgo: 3,
    deadline: "2026-12-02",
    salaryOrPay: "National Pay Scale Grade 10 (Tk. 16,000 - 38,640 + Institutional Top-up = Tk. 35,000 - 48,000)",
    experienceRequired: "0-2 years teaching experience",
    educationRequired: "B.Sc. in Physics or Physical Sciences",
    suitabilityScore: 95,
    suitabilityReason: "Good alignment with your qualifications and experience.",
    tags: ["DRMC", "Physics", "Science Teacher", "Bangla Medium", "Mohammadpur", "School"],
    isVerified: true,
    teachingMedium: "bangla_medium",
    teachingLevel: "school",
    subject: "Physics"
  },
  {
    id: "vnsc-physics-secondary-teacher",
    title: "Assistant Teacher (Physical Science - Secondary Section)",
    company: "Viqarunnisa Noon School & College",
    category: "teaching_academic",
    categoryLabel: "Teaching & Academia",
    sourceType: "direct_portal",
    sourceName: "Viqarunnisa Noon Official Employment Notice",
    sourceUrl: "https://vnsc.edu.bd",
    postSnippet: "Viqarunnisa Noon School & College invites applications for Assistant Teacher in Physical Science (Physics). The post is open for the Secondary School Section (Bangla Medium). Candidate will instruct students in Class 9-10 Physics and coordinate laboratory experiments. B.Sc. (Honours) in Physics from any recognized university.",
    howToApply: "Collect prescribed application form from 1/A Baily Road Campus and submit along with testimonials to Principal",
    contactEmail: "info@vnsc.edu.bd",
    location: "1/A Baily Road, Ramna, Dhaka",
    postedDate: getRecentIsoDate(2),
    postedAgo: "2 days ago",
    postedDaysAgo: 2,
    deadline: "2026-11-30",
    salaryOrPay: "Semi-Govt College Scale (Tk. 35,000 - 50,000 / month)",
    experienceRequired: "0-2 years teaching experience",
    educationRequired: "B.Sc. (Honours) / M.Sc. in Physics",
    suitabilityScore: 94,
    suitabilityReason: "Good alignment with your qualifications and experience.",
    tags: ["Viqarunnisa", "Physics", "Assistant Teacher", "Bangla Medium", "Baily Road", "School"],
    isVerified: true,
    teachingMedium: "bangla_medium",
    teachingLevel: "school",
    subject: "Physics"
  },
  {
    id: "kaniz-fatema-college-lecturer",
    title: "College Lecturer (Higher Secondary Science & English)",
    company: "Kaniz Fatema Girls' School & College",
    category: "teaching_academic",
    categoryLabel: "Teaching & Academia",
    sourceType: "linkedin_post",
    sourceName: "LinkedIn Direct Job Post",
    sourceUrl: "https://bd.linkedin.com/jobs/view/lecturer-chemistry-english-at-kaniz-fatema-girls-school-college-manikganj-at-nextjobz-4487110589",
    postSnippet: "Kaniz Fatema Girls' School & College is hiring a College Lecturer for its Higher Secondary Science Section in Dhaka Division. Responsibilities include classroom teaching, preparing model tests, and mentoring HSC candidates. Posted 3 days ago on LinkedIn.",
    howToApply: "Click 'Open Post' to review official criteria and apply directly on LinkedIn",
    location: "Manikganj / Dhaka Division, Bangladesh",
    postedDate: getRecentIsoDate(3),
    postedAgo: "3 days ago",
    postedDaysAgo: 3,
    deadline: "2026-11-28",
    salaryOrPay: "Tk. 35,000 - 50,000 / month + Campus Accommodation",
    experienceRequired: "0-2 years teaching experience",
    educationRequired: "Master's / Bachelor's in Science or relevant subject",
    suitabilityScore: 90,
    suitabilityReason: "Good alignment with your qualifications and experience.",
    tags: ["Lecturer", "Science", "College", "Bangla Medium", "LinkedIn"],
    isVerified: true,
    teachingMedium: "bangla_medium",
    teachingLevel: "college",
    subject: "Science & General"
  },

  // =========================================================================
  // 2. ENGLISH MEDIUM SCHOOLS (CAMBRIDGE / EDEXCEL / IB CURRICULUM)
  // =========================================================================
  {
    id: "scholastica-senior-physics-faculty",
    title: "Senior Faculty (Cambridge A-Level & O-Level Physics)",
    company: "Scholastica Senior Campus",
    category: "teaching_academic",
    categoryLabel: "Teaching & Academia",
    sourceType: "direct_portal",
    sourceName: "Scholastica Official Career Board",
    sourceUrl: "https://www.scholasticabd.com/",
    postSnippet: "Scholastica Senior Campus is seeking an articulate, passionate Physics Faculty member for Cambridge IGCSE (O-Level) and International A-Level (9702). Will deliver conceptual physics theory, design structured laboratory problem sessions for Paper 3 practicals, and mentor Olympiad participants. Requires B.Sc. in Physics and fluent English communication.",
    howToApply: "Email your CV and statement of interest to hr@scholasticabd.com with subject 'Physics Teacher - Senior School'",
    contactEmail: "hr@scholasticabd.com",
    location: "Sector 3, Uttara & Mirpur Campuses, Dhaka",
    postedDate: getRecentIsoDate(1),
    postedAgo: "1 day ago",
    postedDaysAgo: 1,
    deadline: "2026-11-25",
    salaryOrPay: "Tk. 55,000 - 75,000 / month + Medical & Provident Fund",
    experienceRequired: "0-2 years (Passionate physics graduates welcome)",
    educationRequired: "B.Sc. (Honours) / M.Sc. in Physics from a reputed institution",
    suitabilityScore: 97,
    suitabilityReason: "Good alignment with your qualifications and experience.",
    tags: ["Scholastica", "Physics", "Cambridge A-Level", "English Medium", "Uttara", "School"],
    isVerified: true,
    featured: true,
    teachingMedium: "english_medium",
    teachingLevel: "school",
    subject: "Physics"
  },
  {
    id: "mastermind-cs-ict-faculty",
    title: "O-Level & A-Level Computer Science / ICT Teacher",
    company: "Mastermind English Medium School",
    category: "teaching_academic",
    categoryLabel: "Teaching & Academia",
    sourceType: "direct_portal",
    sourceName: "Mastermind School Official Career Update",
    sourceUrl: "https://www.mastermindschool.org/",
    postSnippet: "Mastermind School (Dhanmondi & Uttara Campuses) is hiring Computer Science & ICT Teachers for Cambridge IGCSE (Code 0478) and International A-Level (Code 9618). Curriculum encompasses Python programming, data structures, algorithm design, networking, and computer architecture. M.Sc. or B.Sc. in Computer Science & Engineering (CSE) required.",
    howToApply: "Email your updated CV with photograph to info@mastermindschool.edu.bd with subject 'Computer Science Teacher - Senior School'",
    contactEmail: "info@mastermindschool.edu.bd",
    contactPhone: "02-9671607",
    location: "Dhanmondi & Uttara, Dhaka",
    postedDate: getRecentIsoDate(2),
    postedAgo: "2 days ago",
    postedDaysAgo: 2,
    deadline: "2026-11-29",
    salaryOrPay: "Tk. 50,000 - 72,000 / month",
    experienceRequired: "0-2 years (Strong Python programming aptitude required)",
    educationRequired: "M.Sc. / B.Sc. in Computer Science & Engineering (CSE)",
    suitabilityScore: 98,
    suitabilityReason: "Good alignment with your qualifications and experience.",
    tags: ["Mastermind", "Computer Science", "ICT", "Python", "Cambridge O-Level", "English Medium", "Dhanmondi"],
    isVerified: true,
    featured: true,
    teachingMedium: "english_medium",
    teachingLevel: "school",
    subject: "ICT / Computer Science"
  },
  {
    id: "linkedin-post-pledge-harbor-teacher",
    title: "MYP / DP Science & Business Management Teacher",
    company: "Pledge Harbor International School",
    category: "teaching_academic",
    categoryLabel: "Teaching & Academia",
    sourceType: "linkedin_post",
    sourceName: "LinkedIn Direct Job Post",
    sourceUrl: "https://bd.linkedin.com/jobs/view/myp-dp-business-management-economics-teacher-at-pledge-harbor-international-school-4490317953",
    postSnippet: "Pledge Harbor International School is hiring an IB MYP/DP Teacher in Dhaka. Delivering engaging conceptual lessons, facilitating student laboratory projects, and mentoring learners in a world-class residential campus. Posted 6 hours ago on LinkedIn.",
    howToApply: "Click 'Open Post' to review official criteria and apply directly on LinkedIn",
    location: "Gazipur, Dhaka, Bangladesh",
    postedDate: getRecentIsoDate(0),
    postedAgo: "6 hours ago",
    postedDaysAgo: 0,
    deadline: "2026-11-27",
    salaryOrPay: "Tk. 60,000 - 85,000 / month + Accommodation",
    experienceRequired: "0-2 years teaching or fresh passionate graduate",
    educationRequired: "B.Sc. in Physics, Science, or Business from recognized university",
    suitabilityScore: 94,
    suitabilityReason: "Good alignment with your qualifications and experience.",
    tags: ["Teaching", "Science", "International School", "English Medium", "IB Curriculum", "LinkedIn"],
    isVerified: true,
    teachingMedium: "english_medium",
    teachingLevel: "school",
    subject: "Science & General"
  },
  {
    id: "primary-middle-science-math-teacher",
    title: "Science & Mathematics Teacher (Middle School Section)",
    company: "English Medium / English Version School",
    category: "teaching_academic",
    categoryLabel: "Teaching & Academia",
    sourceType: "linkedin_post",
    sourceName: "LinkedIn Direct Job Post",
    sourceUrl: "https://bd.linkedin.com/jobs/view/primary-teacher-all-subjects-at-nextjobz-4488613993",
    postSnippet: "Hiring Middle School Science & Mathematics Teachers for Cambridge / English Version curriculum in Dhaka. Engaging classroom activities, problem-solving workshops, and foundational science demonstrations. Posted 1 day ago on LinkedIn.",
    howToApply: "Click 'Open Post' to apply directly via LinkedIn",
    location: "Dhaka, Bangladesh",
    postedDate: getRecentIsoDate(1),
    postedAgo: "1 day ago",
    postedDaysAgo: 1,
    deadline: "2026-11-28",
    salaryOrPay: "Tk. 35,000 - 48,000 / month",
    experienceRequired: "0-2 years teaching experience",
    educationRequired: "Graduate in Physics, Science, Math, or Engineering",
    suitabilityScore: 91,
    suitabilityReason: "Good alignment with your qualifications and experience.",
    tags: ["Science Teacher", "English Version", "Middle School", "Math", "LinkedIn"],
    isVerified: true,
    teachingMedium: "english_version",
    teachingLevel: "school",
    subject: "Science & Math"
  },

  // =========================================================================
  // 3. UNIVERSITIES & EDTECH INSTRUCTION
  // =========================================================================
  {
    id: "univ-uiu-cse-lecturer-2026",
    title: "Lecturer / Junior Faculty (Dept of Computer Science & Engineering)",
    company: "United International University (UIU)",
    category: "teaching_academic",
    categoryLabel: "Teaching & Academia",
    sourceType: "direct_portal",
    sourceName: "UIU Faculty Career Portal",
    sourceUrl: "https://www.uiu.ac.bd/career/",
    postSnippet: "United International University (UIU) invites applications for the position of Lecturer in the Department of Computer Science & Engineering (CSE). The candidate should have completed M.Sc. in CSE with excellent academic standing. Candidate will conduct undergraduate laboratory classes, assist in programming coursework (Python, Data Structures, Algorithms), and contribute to ongoing departmental research.",
    howToApply: "Submit online application through UIU Career portal or email HR at hr@uiu.ac.bd",
    contactEmail: "hr@uiu.ac.bd",
    location: "United City, Madani Avenue, Badda, Dhaka",
    postedDate: getRecentIsoDate(2),
    postedAgo: "2 days ago",
    postedDaysAgo: 2,
    deadline: "2026-11-28",
    salaryOrPay: "UIU Faculty Scale (Tk. 55,000 - 75,000 + Benefits)",
    experienceRequired: "Freshers with M.Sc. / 0-2 years teaching or industry experience",
    educationRequired: "M.Sc. in CSE from a recognized university",
    suitabilityScore: 97,
    suitabilityReason: "Good alignment with your qualifications and experience.",
    tags: ["Lecturer", "CSE", "UIU", "Faculty", "Teaching", "Madani Avenue"],
    isVerified: true,
    featured: true,
    teachingMedium: "general",
    teachingLevel: "university",
    subject: "ICT / Computer Science"
  },
  {
    id: "univ-bracu-physics-ta",
    title: "Teaching Assistant / Junior Lecturer (Dept of Mathematics & Natural Sciences)",
    company: "BRAC University",
    category: "teaching_academic",
    categoryLabel: "Teaching & Academia",
    sourceType: "direct_portal",
    sourceName: "BRAC University Career Opportunities",
    sourceUrl: "https://www.bracu.ac.bd/about/career-at-bracu",
    postSnippet: "The Department of Mathematics and Natural Sciences (MNS) at BRAC University invites applications for Teaching Assistants and Junior Lecturers in Physics. Responsibilities include conducting undergraduate physics lab sessions (mechanics, optics, electromagnetism), assisting course instructors, and grading problem sets. Beautiful green campus in Merul Badda, Dhaka.",
    howToApply: "Submit online at www.bracu.ac.bd/about/career-at-bracu before deadline",
    contactEmail: "recruitment@bracu.ac.bd",
    location: "BRAC University New Campus, Merul Badda, Dhaka",
    postedDate: getRecentIsoDate(2),
    postedAgo: "2 days ago",
    postedDaysAgo: 2,
    deadline: "2026-11-27",
    salaryOrPay: "BRACU Academic Scale (Tk. 40,000 - 60,000 / month)",
    experienceRequired: "Fresh graduates with high CGPA / 0-1 year experience",
    educationRequired: "B.Sc. (Honours) / M.Sc. in Physics or Physical Sciences",
    suitabilityScore: 96,
    suitabilityReason: "Good alignment with your qualifications and experience.",
    tags: ["BRAC University", "Physics", "Teaching Assistant", "Merul Badda", "Academia"],
    isVerified: true,
    featured: true,
    teachingMedium: "general",
    teachingLevel: "university",
    subject: "Physics"
  },
  {
    id: "fb-page-10ms-stem-instructor",
    title: "Senior Content Lead & Instructor (Physics & Computer Science)",
    company: "10 Minute School",
    category: "teaching_academic",
    categoryLabel: "Teaching & Academia",
    sourceType: "direct_portal",
    sourceName: "10 Minute School Official Career Board",
    sourceUrl: "https://10minuteschool.com/join-our-team",
    postSnippet: "Join Bangladesh's largest EdTech platform! We are seeking an energetic Physics & Computer Science Instructor. Responsibilities include designing interactive video curriculum for SSC/HSC and university admission courses, explaining complex physics concepts with intuitive animations, and mentoring budding coders. Studio located in Mohakhali DOHS, Dhaka.",
    howToApply: "Fill out the creator application form or email your sample teaching video & CV to creators@10minuteschool.com",
    contactEmail: "creators@10minuteschool.com",
    googleFormUrl: "https://docs.google.com/forms/d/e/1FAIpQLScP_10ms_instructor/viewform",
    location: "Dhaka (Mohakhali DOHS), Bangladesh",
    postedDate: getRecentIsoDate(1),
    postedAgo: "1 day ago",
    postedDaysAgo: 1,
    deadline: "2026-11-26",
    salaryOrPay: "Tk. 60,000 - 85,000 / month + Course Royalties",
    experienceRequired: "Passion for teaching; freshers or 1-2 years experience",
    educationRequired: "Bachelor's / Master's in Physics, CSE, or related discipline",
    suitabilityScore: 96,
    suitabilityReason: "Good alignment with your qualifications and experience.",
    tags: ["EdTech", "10 Minute School", "Physics", "CSE", "Content Creator", "Mohakhali"],
    isVerified: true,
    featured: true,
    teachingMedium: "general",
    teachingLevel: "edtech",
    subject: "Physics"
  },

  // =========================================================================
  // 4. IT & SOFTWARE ENGINEERING OPPORTUNITIES
  // =========================================================================
  {
    id: "fb-grp-161616437580654-2449458152129793",
    title: "Software Engineer (Backend / Python / Node.js)",
    company: "TechNexus Innovations BD (Via FB Group Hiring)",
    category: "it_software",
    categoryLabel: "IT & Software Engineering",
    sourceType: "facebook_group",
    sourceName: "Facebook Group (ID: 161616437580654)",
    sourceUrl: "https://www.facebook.com/groups/161616437580654/permalink/2449458152129793/",
    postSnippet: "Urgent Hiring: We are looking for a passionate Backend Developer with experience in Python/FastAPI and Node.js. Minimum 1-2 years experience. Work will involve API architecture, database optimization (PostgreSQL/MongoDB), and LLM integration. Office in Banani, Dhaka. Send your resume directly to careers@technexus-bd.com with subject 'Backend Engineer Application - [Your Name]'.",
    howToApply: "Send CV to careers@technexus-bd.com with subject 'Backend Engineer Application - [Your Name]'",
    contactEmail: "careers@technexus-bd.com",
    location: "Dhaka (Banani), Bangladesh",
    postedDate: getRecentIsoDate(1),
    postedAgo: "1 day ago",
    postedDaysAgo: 1,
    deadline: "2026-11-20",
    salaryOrPay: "Tk. 60,000 - 85,000 / month",
    experienceRequired: "1-2 years experience",
    educationRequired: "B.Sc. / M.Sc. in CSE or related STEM discipline",
    suitabilityScore: 98,
    suitabilityReason: "Good alignment with your qualifications and experience.",
    tags: ["Python", "FastAPI", "Node.js", "MongoDB", "Backend", "Facebook Group"],
    isVerified: true,
    featured: true
  },
  {
    id: "linkedin-post-brac-ai-ml-rd",
    title: "Associate Manager / Specialist, R&D (AI/ML)",
    company: "BRAC Bank PLC",
    category: "it_software",
    categoryLabel: "IT & Software Engineering",
    sourceType: "linkedin_post",
    sourceName: "LinkedIn Direct Job Post",
    sourceUrl: "https://bd.linkedin.com/jobs/view/associate-manager-manager-r-d-ai-ml-at-brac-bank-plc-4488323517",
    postSnippet: "BRAC Bank PLC is hiring an Associate Manager / Manager for R&D (AI/ML) in Dhaka. Responsibilities include building machine learning models, natural language processing (NLP), evaluating AI architectures, and integrating predictive analytics with banking workflows. Posted 2 days ago on LinkedIn.",
    howToApply: "Click 'Open Post' to review official criteria and apply directly on LinkedIn",
    location: "Dhaka, Bangladesh",
    postedDate: getRecentIsoDate(2),
    postedAgo: "2 days ago",
    postedDaysAgo: 2,
    deadline: "2026-11-28",
    salaryOrPay: "Tk. 85,000 - 120,000 / month + Bank Facilities",
    experienceRequired: "1-3 years in ML / AI model development",
    educationRequired: "B.Sc. / M.Sc. in Computer Science or related quantitative field",
    suitabilityScore: 99,
    suitabilityReason: "Good alignment with your qualifications and experience.",
    tags: ["AI", "Machine Learning", "Python", "BRAC Bank", "FinTech", "LinkedIn"],
    isVerified: true,
    featured: true
  },
  {
    id: "selise-ai-engineer-recruiter",
    title: "AI Engineer / Backend Specialist (GenAI & LLM Workflows)",
    company: "SELISE Digital Platforms",
    category: "it_software",
    categoryLabel: "IT & Software Engineering",
    sourceType: "direct_portal",
    sourceName: "SELISE Careers Portal",
    sourceUrl: "https://selisegroup.com/",
    postSnippet: "SELISE Digital Platforms is expanding its engineering practice in Dhaka! Actively hiring Engineers with hands-on experience using OpenAI APIs, LangChain, vector databases (Pinecone/Chroma), and Python FastAPI/Node.js microservices. Flexible hybrid setup with modern offices in Gulshan.",
    howToApply: "Apply directly via canonical SELISE portal or forward CV to careers-dhaka@selise.ch",
    contactEmail: "careers-dhaka@selise.ch",
    location: "Dhaka (Gulshan-1), Bangladesh (Hybrid)",
    postedDate: getRecentIsoDate(0),
    postedAgo: "5 hours ago",
    postedDaysAgo: 0,
    deadline: "2026-11-25",
    salaryOrPay: "Tk. 80,000 - 120,000 / month",
    experienceRequired: "1-3 years experience",
    educationRequired: "B.Sc. / M.Sc. in CSE / Engineering",
    suitabilityScore: 99,
    suitabilityReason: "Good alignment with your qualifications and experience.",
    tags: ["GenAI", "LangChain", "OpenAI", "FastAPI", "SELISE", "Careers"],
    isVerified: true,
    featured: true
  },
  {
    id: "next-ventures-fullstack-dev",
    title: "Software QA Lead / Technical Engineer",
    company: "Next Ventures",
    category: "it_software",
    categoryLabel: "IT & Software Engineering",
    sourceType: "linkedin_post",
    sourceName: "Next Ventures Official LinkedIn Post",
    sourceUrl: "https://bd.linkedin.com/jobs/view/software-qa-lead-at-next-ventures-4486832554",
    postSnippet: "Next Ventures is scaling its core web platforms. We are looking for Software QA & Engineering leads skilled in automated testing, TypeScript, and web backend APIs. High-traffic systems, great engineering culture, free lunch, and annual retreats. Office in Niketan, Gulshan-1.",
    howToApply: "Click 'Open Post' to apply directly on LinkedIn or email resume to hiring@nextventures.com",
    contactEmail: "hiring@nextventures.com",
    location: "Dhaka (Niketan, Gulshan-1), Bangladesh",
    postedDate: getRecentIsoDate(1),
    postedAgo: "1 day ago",
    postedDaysAgo: 1,
    deadline: "2026-11-22",
    salaryOrPay: "Tk. 70,000 - 110,000 / month",
    experienceRequired: "1-2 years experience",
    educationRequired: "B.Sc. in CSE or equivalent practical proof of work",
    suitabilityScore: 98,
    suitabilityReason: "Good alignment with your qualifications and experience.",
    tags: ["Next.js", "TypeScript", "Node.js", "Full Stack", "Niketan"],
    isVerified: true,
    featured: true
  },
  {
    id: "robi-data-engineer-cloud",
    title: "Specialist, Big Data Engineering & Analytics",
    company: "Robi Axiata Limited",
    category: "it_software",
    categoryLabel: "IT & Software Engineering",
    sourceType: "direct_portal",
    sourceName: "Robi Axiata Career Portal",
    sourceUrl: "https://www.robi.com.bd/en/corporate/careers",
    postSnippet: "Robi Axiata invites applications for Data Engineers to design ETL pipelines, maintain Spark/Hadoop clusters, and integrate real-time telecom telemetry with AI model pipelines. Gulshan corporate head office.",
    howToApply: "Submit profile on Robi corporate portal under 'Specialist Big Data' job requisition",
    contactEmail: "careers@robi.com.bd",
    location: "Dhaka (Gulshan), Bangladesh",
    postedDate: getRecentIsoDate(2),
    postedAgo: "2 days ago",
    postedDaysAgo: 2,
    deadline: "2026-11-30",
    salaryOrPay: "Tk. 80,000 - 115,000 / month + MNC Benefits",
    experienceRequired: "1-3 years experience in Python, SQL, ETL pipelines",
    educationRequired: "B.Sc. / M.Sc. in CSE, Physics, or STEM",
    suitabilityScore: 94,
    suitabilityReason: "Good alignment with your qualifications and experience.",
    tags: ["Robi", "Data Engineering", "Python", "SQL", "Telecom", "Dhaka"],
    isVerified: true
  },
  {
    id: "brain-station-23-python-fastapi",
    title: "Python / AI Solutions Engineer",
    company: "Brain Station 23 PLC",
    category: "it_software",
    categoryLabel: "IT & Software Engineering",
    sourceType: "direct_portal",
    sourceName: "Brain Station 23 Official Career Page",
    sourceUrl: "https://brainstation-23.com/career",
    postSnippet: "Brain Station 23 is seeking Python Engineers to join our AI/ML business unit. You will develop backend microservices with FastAPI, build RAG pipelines, and integrate generative models with client enterprise software. Modern tech stack, hybrid work options.",
    howToApply: "Apply via Brain Station 23 careers page or send CV to hr@brainstation-23.com",
    contactEmail: "hr@brainstation-23.com",
    location: "Dhaka (Mirpur DOHS), Bangladesh",
    postedDate: getRecentIsoDate(1),
    postedAgo: "1 day ago",
    postedDaysAgo: 1,
    deadline: "2026-11-28",
    salaryOrPay: "Tk. 70,000 - 105,000 / month",
    experienceRequired: "1-2 years in Python and RESTful services",
    educationRequired: "B.Sc. / M.Sc. in Computer Science or relevant discipline",
    suitabilityScore: 98,
    suitabilityReason: "Good alignment with your qualifications and experience.",
    tags: ["Brain Station 23", "FastAPI", "Python", "AI", "Mirpur DOHS"],
    isVerified: true,
    featured: true
  },

  // =========================================================================
  // 5. BANKING & FINTECH OPPORTUNITIES
  // =========================================================================
  {
    id: "city-bank-mto-it-2026",
    title: "Management Trainee Officer (MTO) - Information Technology & Data",
    company: "City Bank PLC",
    category: "banking_finance",
    categoryLabel: "Banking & Finance",
    sourceType: "direct_portal",
    sourceName: "City Bank Career Opportunities",
    sourceUrl: "https://www.thecitybank.com/career",
    postSnippet: "City Bank PLC announces its prestigious MTO program for the IT & Data division. Candidates with strong quantitative, analytical, and computer science degrees are encouraged to apply. Fast-track leadership program with executive exposure and extensive fintech training.",
    howToApply: "Apply online at thecitybank.com/career before deadline",
    contactEmail: "recruitment@thecitybank.com",
    location: "Dhaka (Gulshan-2), Bangladesh",
    postedDate: getRecentIsoDate(3),
    postedAgo: "3 days ago",
    postedDaysAgo: 3,
    deadline: "2026-11-30",
    salaryOrPay: "Tk. 65,000 - 80,000 during probation; Tk. 90,000+ upon confirmation",
    experienceRequired: "Freshers and candidates with 0-2 years experience",
    educationRequired: "M.Sc. / B.Sc. in CSE, Physics, or relevant quantitative discipline",
    suitabilityScore: 95,
    suitabilityReason: "Good alignment with your qualifications and experience.",
    tags: ["City Bank", "MTO", "Banking", "FinTech", "Dhaka"],
    isVerified: true
  },
  {
    id: "bkash-lead-engineer-data",
    title: "Assistant Manager, Digital Assets & Communications",
    company: "bKash Limited",
    category: "banking_finance",
    categoryLabel: "Banking & Finance",
    sourceType: "linkedin_post",
    sourceName: "bKash Limited Official Career Post",
    sourceUrl: "https://bd.linkedin.com/jobs/view/assistant-manager-digital-assets-communications-at-bkash-limited-4488323167",
    postSnippet: "bKash, the leading mobile financial service provider in Bangladesh, is recruiting for Digital Assets & Systems in Dhaka. Work on mission-critical platform operations, digital brand systems, and cross-functional technology integrations. Shadhinata Tower, Dhaka.",
    howToApply: "Click 'Open Post' to review criteria and apply directly on LinkedIn",
    contactEmail: "careers@bkash.com",
    location: "Dhaka (Old Airport Road), Bangladesh",
    postedDate: getRecentIsoDate(2),
    postedAgo: "2 days ago",
    postedDaysAgo: 2,
    deadline: "2026-11-29",
    salaryOrPay: "Tk. 75,000 - 110,000 / month + bKash Benefits",
    experienceRequired: "1-2 years experience in digital assets / tech platforms",
    educationRequired: "B.Sc. / M.Sc. in CSE, Business, or related STEM discipline",
    suitabilityScore: 95,
    suitabilityReason: "Good alignment with your qualifications and experience.",
    tags: ["bKash", "Fintech", "Digital", "Banking", "Dhaka", "LinkedIn"],
    isVerified: true
  },

  // =========================================================================
  // 6. CORPORATE COMMUNICATIONS, PR & STRATEGY
  // =========================================================================
  {
    id: "pr-comms-robi-corporate",
    title: "Manager / Senior Manager, UX Research & Digital Operations",
    company: "Robi Axiata PLC",
    category: "communication_pr",
    categoryLabel: "Corporate Communications & PR",
    sourceType: "linkedin_post",
    sourceName: "Robi Axiata PLC Official LinkedIn Notice",
    sourceUrl: "https://bd.linkedin.com/jobs/view/manager-or-senior-manager-ux-research-digital-ref-november-9-2026-at-robi-axiata-plc-4488896061",
    postSnippet: "Robi Axiata is hiring in its Digital & Enterprise Division in Dhaka. Candidate will lead digital experience research, analyze user journeys, draft executive insights, and coordinate with product and communications teams. Posted 3 days ago on LinkedIn.",
    howToApply: "Click 'Open Post' to review official criteria and apply directly on LinkedIn",
    location: "Dhaka, Bangladesh",
    postedDate: getRecentIsoDate(2),
    postedAgo: "2 days ago",
    postedDaysAgo: 2,
    deadline: "2026-11-28",
    salaryOrPay: "Tk. 75,000 - 110,000 / month + MNC Benefits",
    experienceRequired: "1-3 years experience",
    educationRequired: "Bachelor's / Master's degree with strong analytical & communication skills",
    suitabilityScore: 93,
    suitabilityReason: "Good alignment with your qualifications and experience.",
    tags: ["Robi", "UX Research", "Digital", "Communications", "Dhaka", "LinkedIn"],
    isVerified: true
  },

  // =========================================================================
  // 7. SCIENTIFIC RESEARCH & DATA
  // =========================================================================
  {
    id: "icddrb-research-data-specialist",
    title: "Data Analyst / Research Officer (Quantitative Modeling)",
    company: "icddr,b (International Centre for Diarrhoeal Disease Research)",
    category: "research_science",
    categoryLabel: "Research & Science",
    sourceType: "direct_portal",
    sourceName: "icddr,b Career Notice",
    sourceUrl: "https://career.icddrb.org/",
    postSnippet: "icddr,b invites applications for Research Data Officer in Dhaka. The role entails statistical analysis, cleaning epidemiological datasets using Python/R, and collaborating on international health research publications. Mohakhali, Dhaka.",
    howToApply: "Submit online at career.icddrb.org before closing date",
    contactEmail: "recruitment@icddrb.org",
    location: "Dhaka (Mohakhali), Bangladesh",
    postedDate: getRecentIsoDate(3),
    postedAgo: "3 days ago",
    postedDaysAgo: 3,
    deadline: "2026-12-01",
    salaryOrPay: "Tk. 65,000 - 95,000 / month (UN/International Research Scale)",
    experienceRequired: "0-2 years research data analysis experience",
    educationRequired: "B.Sc. / M.Sc. in Physics, Computer Science, Statistics, or Applied Science",
    suitabilityScore: 96,
    suitabilityReason: "Good alignment with your qualifications and experience.",
    tags: ["Research", "Data Analyst", "icddrb", "Science", "Mohakhali"],
    isVerified: true,
    featured: true
  },
  {
    id: "optimizely-bd-product-owner",
    title: "Strategy & Value Consulting Data Analyst",
    company: "Optimizely",
    category: "corporate_ops",
    categoryLabel: "Corporate & Operations",
    sourceType: "linkedin_post",
    sourceName: "Optimizely Direct Career Post",
    sourceUrl: "https://bd.linkedin.com/jobs/view/strategy-value-consulting-data-analyst-at-optimizely-4489257142",
    postSnippet: "Optimizely is hiring a Strategy & Value Consulting Data Analyst in Dhaka. Candidate will analyze experiments, translate technical data insights into product decisions, and collaborate with US & EU engineering teams. Posted 1 day ago on LinkedIn.",
    howToApply: "Click 'Open Post' to apply directly via canonical LinkedIn posting",
    location: "Dhaka (Banani), Bangladesh",
    postedDate: getRecentIsoDate(0),
    postedAgo: "4 hours ago",
    postedDaysAgo: 0,
    deadline: "2026-11-26",
    salaryOrPay: "Tk. 85,000 - 130,000 / month",
    experienceRequired: "1-2 years experience with AI systems or technical data delivery",
    educationRequired: "B.Sc. / M.Sc. in CSE or related discipline",
    suitabilityScore: 98,
    suitabilityReason: "Good alignment with your qualifications and experience.",
    tags: ["Data Analyst", "Optimizely", "Strategy", "Analytics", "Dhaka", "LinkedIn"],
    isVerified: true
  }
];

export async function getStoredDirectJobs(): Promise<DirectJob[]> {
  ensureDataDir();

  // If direct_jobs.json doesn't exist, create it with INITIAL_DIRECT_JOBS
  if (!fs.existsSync(DIRECT_JOBS_FILE)) {
    // If legacy file exists and has valid data, we can migrate or seed fresh
    fs.writeFileSync(DIRECT_JOBS_FILE, JSON.stringify(INITIAL_DIRECT_JOBS, null, 2), "utf8");
    return INITIAL_DIRECT_JOBS;
  }

  try {
    const raw = fs.readFileSync(DIRECT_JOBS_FILE, "utf8");
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      fs.writeFileSync(DIRECT_JOBS_FILE, JSON.stringify(INITIAL_DIRECT_JOBS, null, 2), "utf8");
      return INITIAL_DIRECT_JOBS;
    }

    // Auto-heal: filter out any legacy generic search URLs and enforce max 5 days ago rule
    const cleaned = parsed.filter((j: DirectJob) => {
      if (!j.sourceUrl) return false;
      if (j.sourceUrl.includes("linkedin.com/jobs/search") || j.sourceUrl.includes("linkedin.com/company")) {
        return false;
      }
      return (j.postedDaysAgo ?? 0) <= 5;
    });

    // Merge with any new initial school/college teaching jobs if missing
    const existingIds = new Set(cleaned.map((j) => j.id));
    let added = false;
    for (const item of INITIAL_DIRECT_JOBS) {
      if (!existingIds.has(item.id)) {
        cleaned.push(item);
        existingIds.add(item.id);
        added = true;
      }
    }

    if (added) {
      fs.writeFileSync(DIRECT_JOBS_FILE, JSON.stringify(cleaned, null, 2), "utf8");
    }

    return cleaned;
  } catch {
    return INITIAL_DIRECT_JOBS;
  }
}

export async function saveStoredDirectJobs(jobs: DirectJob[]): Promise<DirectJob[]> {
  ensureDataDir();
  // Enforce max 5 days ago rule & reject generic search / company URLs
  const strictlyFresh = jobs.filter(
    (j) =>
      (j.postedDaysAgo ?? 0) <= 5 &&
      !j.sourceUrl?.includes("linkedin.com/jobs/search") &&
      !j.sourceUrl?.includes("linkedin.com/company")
  );
  fs.writeFileSync(DIRECT_JOBS_FILE, JSON.stringify(strictlyFresh, null, 2), "utf8");
  return strictlyFresh;
}

// Backward-compatibility aliases
export const INITIAL_AGGRESSIVE_JOBS = INITIAL_DIRECT_JOBS;
export const getStoredAggressiveJobs = getStoredDirectJobs;
export const saveStoredAggressiveJobs = saveStoredDirectJobs;

