/**
 * Keyword helpers used by the ATS checker and the no-AI fallback.
 * The dictionary covers common skills across tech, QA, data, business and management roles.
 */

const KEYWORD_DICTIONARY = [
  // Languages & frameworks
  "JavaScript", "TypeScript", "Python", "Java", "C#", "C++", "Go", "Rust", "PHP", "Ruby", "Kotlin", "Swift", "Dart", "SQL",
  "React", "React.js", "Next.js", "Vue", "Angular", "Node.js", "Express", "NestJS", "Django", "Flask", "FastAPI", "Spring Boot",
  ".NET", "Laravel", "Flutter", "React Native", "Tailwind CSS", "HTML", "CSS", "GraphQL", "REST", "REST APIs", "gRPC",
  // Data, AI
  "PostgreSQL", "MySQL", "MongoDB", "Redis", "Elasticsearch", "Kafka", "Spark", "Airflow", "dbt", "Snowflake", "BigQuery",
  "Pandas", "NumPy", "scikit-learn", "TensorFlow", "PyTorch", "LLM", "LLMs", "RAG", "LangChain", "NLP", "Computer Vision",
  "Machine Learning", "Deep Learning", "Data Analysis", "Data Visualization", "Power BI", "Tableau", "Excel", "Statistics",
  "Prompt Engineering", "Generative AI", "MLOps", "ETL",
  // Cloud & DevOps
  "AWS", "Azure", "GCP", "Docker", "Kubernetes", "Terraform", "CI/CD", "GitHub Actions", "Jenkins", "Linux", "Git", "Microservices",
  "Serverless", "Monitoring", "Observability",
  // QA
  "Quality Assurance", "Test Automation", "Manual Testing", "Selenium", "Cypress", "Playwright", "Jest", "JUnit", "Postman",
  "API Testing", "Regression Testing", "Performance Testing", "JMeter", "Test Cases", "Test Plans", "Bug Tracking", "Jira",
  "Agile", "Scrum", "SDLC", "STLC", "UAT",
  // Business, management, operations
  "Project Management", "Product Management", "Stakeholder Management", "Team Leadership", "People Management", "Strategy",
  "Business Development", "Operations", "Process Improvement", "Budgeting", "Forecasting", "Financial Analysis", "Reporting",
  "KPI", "OKRs", "Negotiation", "Vendor Management", "Supply Chain", "Procurement", "Customer Service", "Client Relationship",
  "Sales", "Marketing", "Digital Marketing", "SEO", "Content Writing", "Communication", "Presentation", "Public Speaking",
  "Problem Solving", "Critical Thinking", "Teamwork", "Time Management", "Attention to Detail", "Analytical Skills",
  "Research", "Documentation", "Training", "Mentoring", "Compliance", "Risk Management", "Audit", "Accounting", "ERP", "SAP",
  "CRM", "Salesforce", "MS Office", "Google Workspace", "Teaching", "Curriculum Development", "Lesson Planning",
  "Bengali", "English",
];

export function normalizeKeyword(k: string): string {
  return k
    .toLowerCase()
    .replace(/\.js\b/g, "js")
    .replace(/[^a-z0-9+#/ ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function escapeRe(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** True when `keyword` appears in `normalizedText` (already passed through normalizeKeyword). */
export function containsKeyword(normalizedText: string, keyword: string): boolean {
  const k = normalizeKeyword(keyword);
  if (!k) return false;
  const re = new RegExp(`(^|[^a-z0-9+#])${escapeRe(k)}($|[^a-z0-9+#])`);
  if (re.test(normalizedText)) return true;
  // Simple plural/singular tolerance ("test case" vs "test cases").
  if (k.endsWith("s") && k.length > 4) return containsKeyword(normalizedText, k.slice(0, -1));
  return false;
}

/** Dictionary-based keyword extraction for when AI analysis is unavailable. */
export function extractKeywords(text: string, limit = 25): string[] {
  const norm = normalizeKeyword(text);
  const found: { k: string; count: number }[] = [];
  const seen = new Set<string>();
  for (const k of KEYWORD_DICTIONARY) {
    const nk = normalizeKeyword(k);
    if (seen.has(nk)) continue;
    if (containsKeyword(norm, k)) {
      seen.add(nk);
      const count = norm.split(nk).length - 1;
      found.push({ k, count: Math.max(1, count) });
    }
  }
  return found
    .sort((a, b) => b.count - a.count)
    .slice(0, limit)
    .map((f) => f.k);
}

export function relevanceScore(text: string, keywords: string[]): number {
  if (keywords.length === 0) return 0;
  const norm = normalizeKeyword(text);
  return keywords.reduce((sum, k) => sum + (containsKeyword(norm, k) ? 1 : 0), 0);
}
