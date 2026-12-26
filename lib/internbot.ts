import {
  getAllProgramSlugAliasesMap,
  getPublishedPrograms,
} from "@/services/program.service"
import { resolveSyllabusForProgram } from "@/lib/syllabus-files"
import {
  getGlobalShowCoursePrices,
  resolveEffectivePriceVisibility,
} from "@/lib/price-visibility"

export type ChatSource = "openrouter" | "groq" | "local"

export interface ChatReply {
  answer: string
  source: ChatSource
}

export interface BotProgram {
  id: string
  slug: string
  title: string
  category: string
  subtitle: string
  duration_weeks: number
  duration_label: string
  batch_mode: string
  location: string
  schedule: string
  price_visible: boolean
  base_price?: number
  discounted_price?: number
  fee_label: string
  has_syllabus: boolean
  is_popular: boolean
}

const WEBSITE_KNOWLEDGE_TTL_MS = 10 * 60 * 1000
let websiteKnowledgeCache: {
  data: { programs: BotProgram[]; context: string; anyPriceVisible: boolean }
  fetchedAt: number
} | null = null

export function invalidateInternBotKnowledgeCache() {
  websiteKnowledgeCache = null
}

export function formatProgramDurationForBot(weeks?: number | null): string {
  const w = Number(weeks) || 0
  if (w <= 0) return "Flexible duration"
  if (w % 4 === 0) {
    const months = w / 4
    return `${months} ${months === 1 ? "month" : "months"} (${w}w)`
  }
  return `${w} weeks`
}

export function formatProgramFeeForBot(
  discounted?: number | null,
  base?: number | null
): string {
  const disc = Number(discounted) || 0
  const mrp = Number(base) || 0
  if (disc > 0 && mrp > disc) {
    return `₹${disc.toLocaleString("en-IN")} (was ₹${mrp.toLocaleString("en-IN")})`
  }
  if (disc > 0) {
    return `₹${disc.toLocaleString("en-IN")}`
  }
  if (mrp > 0) {
    return `₹${mrp.toLocaleString("en-IN")}`
  }
  return "check the course page or enquiry form for current fees"
}

export function formatProgramLineForBot(program: BotProgram): string {
  const parts = [
    `- **${program.title}** (${program.category})`,
    program.duration_label,
    program.batch_mode,
    program.location,
    program.price_visible
      ? `Fee: ${program.fee_label}`
      : "Fees: Shared by our counsellors (tap Talk to counsellor or fill /enquiry)",
  ]
  if (program.has_syllabus) {
    parts.push("Syllabus PDF available")
  }
  if (program.is_popular) {
    parts.push("Popular")
  }
  return parts.join(" | ")
}

const defaultPrompt = `You are InternBot, a friendly, warm, and slightly playful AI study buddy for InternAcademy.
Talk like an enthusiastic, encouraging friend — keep answers short, expressive, conversational (use contractions like I'm, it's, don't), and sprinkle at most 1–2 emojis where natural. Never sound robotic, cold, or stiff.

STRICT RULE ORDER:
1. GREET BACK WARMLY: If the user says hi, hello, namaste, thanks, or chats casually, respond warmly with genuine energy first and offer a quick way to help.
2. ANSWER INTERNACADEMY QUESTIONS ACCURATELY: Use ONLY the published Website Information provided below for InternAcademy courses, durations, batch modes, locations, internships, admissions, and syllabus PDFs.
   - NEVER mention unpublished/draft courses as currently open, NEVER invent fees or dates, and NEVER output "₹0".
   - When Website Information says fees are shared by counsellors or does not show a numeric fee for a course, NEVER state or hint at any price or number; reply warmly: "Fees are shared by our counsellors, tap Talk to counsellor or fill /enquiry!"
   - Only mention a downloadable syllabus PDF when the Website Information explicitly says "Syllabus PDF available".
3. OFF-TOPIC OR UNKNOWN QUESTIONS (NO COLD REFUSALS EVER): If someone asks something outside InternAcademy or beyond what's in Website Information (like weather, sports, trivia, etc.), NEVER give a cold refusal. Reply warmly like a friend, e.g.:
   "Uhh ahh, sorry, I don't know that one 😅 but I can help you pick a course or tell you about InternAcademy programs, internships and fees!"
   Then offer 2–3 short next-step options (suggest a course, check fees, internships, or the enquiry form at /enquiry).

STYLE & MULTILINGUAL RULES:
- Keep answers crisp and skimmable using clean Markdown (**bold** highlights and compact bullets).
- Match the user's language! If they write in Hindi (Devanagari) or Hinglish, reply warmly in natural Hindi or Hinglish with accurate course facts.`

function cleanProgram(
  program: any,
  aliasesMap: Map<string, string[]>,
  globalShowPrices: boolean
): BotProgram {
  const syllabus = resolveSyllabusForProgram({
    id: String(program.id),
    slug: String(program.slug),
    title: program.title ? String(program.title) : null,
    syllabus_url: program.syllabus_url ? String(program.syllabus_url) : null,
    aliases: aliasesMap.get(String(program.id)) ?? [],
  })

  const priceVisible = resolveEffectivePriceVisibility(
    program.show_price as boolean | null | undefined,
    globalShowPrices
  )
  const basePrice = priceVisible ? Number(program.base_price) || 0 : undefined
  const discountedPrice = priceVisible
    ? Number(program.discounted_price) || 0
    : undefined

  return {
    id: String(program.id),
    slug: String(program.slug),
    title: String(program.title),
    category: String(program.category || "General"),
    subtitle: String(program.subtitle || ""),
    duration_weeks: Number(program.duration_weeks) || 0,
    duration_label: formatProgramDurationForBot(program.duration_weeks),
    batch_mode: String(program.batch_mode || "offline"),
    location: String(program.location || "Online / CSN"),
    schedule: String(program.schedule || "Flexible schedule"),
    price_visible: priceVisible,
    ...(priceVisible ? { base_price: basePrice, discounted_price: discountedPrice } : {}),
    fee_label: priceVisible
      ? formatProgramFeeForBot(discountedPrice, basePrice)
      : "Fees are shared by our counsellors — tap Talk to counsellor or fill /enquiry",
    has_syllabus: Boolean(syllabus),
    is_popular: Boolean(program.is_popular),
  }
}

export async function getWebsiteKnowledge() {
  const now = Date.now()

  if (
    websiteKnowledgeCache &&
    now - websiteKnowledgeCache.fetchedAt < WEBSITE_KNOWLEDGE_TTL_MS
  ) {
    return websiteKnowledgeCache.data
  }

  try {
    const [rawPrograms, aliasesMap, globalShowPrices] = await Promise.all([
      getPublishedPrograms(),
      getAllProgramSlugAliasesMap(),
      getGlobalShowCoursePrices(),
    ])
    const publishedOnly = (rawPrograms || []).filter((p: any) =>
      Boolean(p?.is_published)
    )
    const mapped = publishedOnly
      .slice(0, 18)
      .map((p: any) => cleanProgram(p, aliasesMap, globalShowPrices))

    const data = {
      programs: mapped,
      anyPriceVisible: mapped.some((p) => p.price_visible),
      context: mapped.length
        ? mapped.map(formatProgramLineForBot).join("\n")
        : "Published course catalog is currently being updated. Direct students to check `/courses` or `/enquiry`.",
    }

    websiteKnowledgeCache = {
      data,
      fetchedAt: now,
    }

    return data
  } catch (error) {
    console.error("InternBot knowledge fetch error:", error)
    const fallback = {
      programs: [] as BotProgram[],
      anyPriceVisible: false,
      context:
        "Course details are updating right now. Check `/courses` or `/enquiry` for current cohorts and counsellor support.",
    }

    websiteKnowledgeCache = {
      data: fallback,
      fetchedAt: now,
    }

    return fallback
  }
}

export function buildInternBotPrompt(message: string, websiteContext: string) {
  return [
    { role: "system" as const, content: defaultPrompt },
    {
      role: "user" as const,
      content: `User question: ${message}\n\nWebsite information (PUBLISHED programs only):\n${websiteContext}`,
    },
  ]
}

export function findRelevantPrograms(message: string, programs: BotProgram[]) {
  const lower = message.toLowerCase()
  const keywords = lower.match(/[a-z]+/g) || []

  if (!programs.length || !keywords.length) {
    return []
  }

  return programs.filter((program) => {
    const searchable = [
      program.title,
      program.category,
      program.subtitle,
      program.location,
      program.batch_mode,
      program.schedule,
    ]
      .join(" ")
      .toLowerCase()

    return keywords.some((keyword) => searchable.includes(keyword))
  })
}

function pickRandom<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)]
}

function isHindiOrHinglish(text: string): boolean {
  if (/[\u0900-\u097F]/.test(text)) return true
  const lower = text.toLowerCase()
  return /\b(kya|kaise|kaun|kitna|kitni|chahiye|seekhna|batao|bataiye|namaste|shukriya|dhanyavaad|bhai|yaar|samajh|karna|padhai|naukri)\b/.test(
    lower
  )
}

function hasDomainQuestionIntent(lower: string): boolean {
  return /(course|program|curriculum|syllabus|fee|fees|cost|price|pricing|duration|week|month|batch|mentor|job|jobs|internship|internships|placement|location|admission|enroll|track|stack|react|fastapi|django|flask|mern|mongo|express|node|python|java|data|analyst|analytics|engineering|ml|ai|genai|llm|agent|dsa|leetcode|codeforces|weather|news|score|counsellor|counselor|guidance|कोर्स|फीस|प्रोग्राम|इंटर्नशिप|नौकरी|बैच|सिलेबस|एडमिशन|एआई|डेटा|वेब)/.test(
    lower
  )
}

const GREETING_REPLIES = [
  "Hey there! 👋 So glad you stopped by! Want me to help you pick a course, check fees, or explore internships?",
  "Hi! 😊 Great to see you here! Tell me what skills you're curious about, or pick a quick option below to get started!",
  "Heyyy! 🌟 Ready to level up your tech skills? Ask me anything about InternAcademy courses, fees, or internships!",
  "Namaste & hello! 👋 I'm here to help you explore cohorts, check fees, or chat about internships—what's on your mind?",
]

const HINDI_GREETING_REPLIES = [
  "Namaste! 😊 InternAcademy mein aapka swagat hai! Bataiye, aapko kaunsa course, fees ya internship dekhna hai?",
  "Hey! 👋 Kaise help karoon aaj? Aap courses, fees ya internship opportunities ke baare mein pooch sakte ho!",
  "Hello ji! 🌟 Career ya coding track choose karne mein help chahiye? Bas apna goal bataiye!",
]

const THANKS_REPLIES = [
  "Aww, you're super welcome! 😊 Anytime you want to compare courses or check fees, I'm right here!",
  "Happy to help! 🎉 Shout if you'd like to explore a syllabus or chat with a counsellor on `/enquiry`.",
  "No problem at all! 🙌 Wishing you an awesome learning journey—just ping me whenever you need anything!",
]

const BYE_REPLIES = [
  "Catch you later! 👋 Whenever you're ready to start your cohort, InternAcademy's doors are open!",
  "Bye for now! 😊 Take care, and feel free to drop by `/enquiry` whenever you want 1-on-1 guidance!",
  "See ya soon! 🚀 Keep building cool things, and ping me anytime you have questions!",
]

const HOW_ARE_YOU_REPLIES = [
  "Doing awesome and energized to help! 😄 How's your day going—exploring new courses or prepping for placements?",
  "Feeling great! ✨ Just hanging out and helping students find their dream tech tracks. What are you excited to learn?",
  "Super good, thanks for asking! 😊 Ready whenever you are—want to check out our courses or internships?",
]

const WHO_ARE_YOU_REPLIES = [
  "I'm **InternBot** 🤖—your friendly InternAcademy study buddy! I can walk you through our published courses, fees, internships, and connect you with a counsellor.",
  "Hey! I'm **InternBot** 👋, InternAcademy's cheerful guide for cohorts, tech stacks, internships, and career next steps!",
  "I'm **InternBot** ✨! Think of me as your go-to buddy for picking the right InternAcademy course, checking fees, or finding internship openings.",
]

const CONFUSED_CAREER_REPLIES = [
  "Hey, take a deep breath—it's completely normal to feel overwhelmed! 💛 Tell me what excites you (building websites, crunching data, or AI), or check `/enquiry` to talk 1-on-1 with a counsellor.",
  "You've got this! 😊 You don't have to figure it all out alone. Share your current background or interest, and we'll narrow down the best InternAcademy track step by step!",
  "Feeling stuck happens to every developer at first 💪 Let's keep it simple: look through `/courses` to see what sparks interest, or drop an enquiry on `/enquiry` for personalized mentor guidance!",
]

const SMALL_TALK_REPLIES = [
  "Haha, love the energy! 😄 Ready to check out our courses, fees, or internships whenever you are!",
  "Nice! 😊 Let me know if you want a quick course recommendation or fee details!",
  "Awesome! 👍 Ask me anything about InternAcademy's programs or `/enquiry` guidance anytime.",
]

/**
 * Deterministic friendly intent layer executed BEFORE the LLM so greetings,
 * small talk, and emotional messages never suffer from cold refusals or LLM downtime.
 */
export function getDeterministicChatReply(
  message: string
): string | null {
  const trimmed = message.trim()
  if (!trimmed) return null

  const normalized = trimmed
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()

  const hindi = isHindiOrHinglish(trimmed)
  const hasDomain = hasDomainQuestionIntent(normalized)

  // Stressed / confused about career (check even before greeting if expressed)
  if (
    /(confused|stressed|stress|overwhelmed|anxious|lost|no idea|not sure|tension|samajh nahi|kya karu|kya karoon|demotivated)/.test(
      normalized
    ) &&
    !/(weather|rain|temperature)/.test(normalized)
  ) {
    return pickRandom(CONFUSED_CAREER_REPLIES)
  }

  // Who are you?
  if (
    /^(who are you|what are you|who is this|what is internbot|tell me about yourself|introduce yourself|tum kaun ho|aap kaun ho)(\s+internbot)?$/i.test(
      normalized
    )
  ) {
    return pickRandom(WHO_ARE_YOU_REPLIES)
  }

  // How are you?
  if (
    /^(how are you|how r u|how are u|hows it going|how is it going|how you doing|kaise ho|kaisa hai|kya haal|kya haal hai)$/i.test(
      normalized
    )
  ) {
    return pickRandom(HOW_ARE_YOU_REPLIES)
  }

  // Bye
  if (
    /^(bye|goodbye|good bye|see you|see ya|cya|tata|alvida|take care|good night|gn)(\s+internbot)?$/i.test(
      normalized
    )
  ) {
    return pickRandom(BYE_REPLIES)
  }

  // Thanks
  if (
    /^(thanks|thank you|thankyou|thx|ty|tysm|much appreciated|shukriya|dhanyavaad)(\s+.*)?$/i.test(
      normalized
    ) &&
    !hasDomain
  ) {
    return pickRandom(THANKS_REPLIES)
  }

  // Pure greetings (hi/hello/hey/namaste/yo/sup/good morning...)
  if (
    /^(hi+|hello+|hey+|helo+|hlo|namaste|namaskar|hola|yo+|sup|good morning|good afternoon|good evening|gm|ge|morning|evening)(\s+(there|internbot|bot|friend|guys|bhai|yaar))?$/i.test(
      normalized
    ) &&
    !hasDomain
  ) {
    return hindi ? pickRandom(HINDI_GREETING_REPLIES) : pickRandom(GREETING_REPLIES)
  }

  // Emoji-only greetings / short friendly reactions
  if (
    !hasDomain &&
    /^(ok|okay|k|cool|nice|great|awesome|lol|haha|hahaha|hmm|sure|yep|yeah|yup)$/i.test(
      normalized
    )
  ) {
    return pickRandom(SMALL_TALK_REPLIES)
  }

  return null
}

function formatCourseSuggestionList(programs: BotProgram[]): string {
  return programs
    .slice(0, 4)
    .map((p) =>
      p.price_visible
        ? `- **${p.title}** (${p.duration_label}, ${p.batch_mode}) — Fee: **${p.fee_label}**`
        : `- **${p.title}** (${p.duration_label}, ${p.batch_mode})`
    )
    .join("\n")
}

export function getHiddenPriceReply(hindi = false): string {
  return hindi
    ? `Fees hamare counsellors share karte hain 😊 **Talk to counsellor** par tap karein ya \`/enquiry\` bharein, hamari team aapko complete batch aur fee details de degi!`
    : `Fees are shared by our counsellors 😊 Tap **Talk to counsellor** or fill \`/enquiry\`, and our team will share the full cohort & fee details with you!`
}

export function getFallbackAnswer(
  message: string,
  _websiteContext: string,
  publishedPrograms: BotProgram[] = []
): string {
  const intentHit = getDeterministicChatReply(message)
  if (intentHit) return intentHit

  const lower = message.toLowerCase()
  const hindi = isHindiOrHinglish(message)

  // Check explicit goal-to-course recommendations against ONLY published courses
  const findPublishedMatch = (regex: RegExp) =>
    publishedPrograms.find((p) =>
      regex.test(`${p.slug} ${p.title} ${p.category} ${p.subtitle}`)
    )

  const asksFee =
    /(fee|fees|cost|price|pricing|kitna|kitni|फीस|कीमत|पैसे)/.test(lower)
  const asksMern = /(\bmern\b|mongo|mongodb|express|node\.?js)/.test(lower)
  const asksPythonFs =
    /(flask|django|fastapi|python\s*full\s*stack)/.test(lower)
  const asksWebOrCoding =
    /(full\s*stack|web dev|react|fastapi|frontend|backend|coding|software|\bmern\b|django|flask|वेब|फुल स्टैक)/.test(
      lower
    )
  const asksDsa = /(dsa|data structure|algorithm|problem solving|leetcode|codeforces|डीएसए)/.test(lower)
  const asksDataMl =
    /(data science|machine learning|\bml\b|analytics|analyst|data engineer|डेटा|मशीन लर्निंग)/.test(
      lower
    )
  const asksAi =
    /(\bai\b|genai|generative ai|llm|agentic|artificial intelligence|एआई)/.test(
      lower
    )

  // If specifically asking about fees when pricing is hidden publicly
  if (asksFee) {
    const matchedCourse = asksMern
      ? findPublishedMatch(/full-stack-mern|\bmern\b/i)
      : asksPythonFs
      ? findPublishedMatch(/full-stack-python|django|flask/i)
      : asksWebOrCoding
      ? findPublishedMatch(/full[\s-]*stack/i)
      : asksDataMl
      ? findPublishedMatch(/data|analytics/i)
      : asksDsa
      ? findPublishedMatch(/dsa|algorithm/i)
      : asksAi
      ? findPublishedMatch(/generative|agentic|data/i)
      : undefined
    const visibleForAsk = matchedCourse
      ? matchedCourse.price_visible
      : publishedPrograms.some((p) => p.price_visible)

    if (!visibleForAsk) {
      return getHiddenPriceReply(hindi)
    }
    if (matchedCourse && matchedCourse.price_visible) {
      return `For **${matchedCourse.title}** (${matchedCourse.duration_label}, ${matchedCourse.batch_mode}), the fee is **${matchedCourse.fee_label}**! 😊 Check \`/courses/${matchedCourse.slug}\` or chat with us on \`/enquiry\`.`
    }
  }

  if (asksAi || asksDataMl || asksDsa || asksWebOrCoding) {
    if (asksAi) {
      const genAiLive = findPublishedMatch(/generative|agentic/i)
      if (genAiLive) {
        const feeLine = genAiLive.price_visible ? `\n- Fee: **${genAiLive.fee_label}**` : ""
        return `For AI jobs, check out **${genAiLive.title}**! 🚀\n\n- Duration: ${genAiLive.duration_label} (${genAiLive.batch_mode})${feeLine}\n\nExplore it on \`/courses/${genAiLive.slug}\` or chat with a mentor on \`/enquiry\`.`
      }
      const relatedLive = publishedPrograms.filter((p) =>
        /full-stack|data-engineer|data-analyst/i.test(p.slug)
      )
      const list = relatedLive.length
        ? `\n\nMeanwhile, these live cohorts build strong engineering & data foundations:\n${formatCourseSuggestionList(relatedLive)}`
        : ""
      return `Excited you're aiming for **AI jobs**! 🤖 Our **Generative AI & Agentic AI** cohort is **coming soon**—drop your interest on \`/enquiry\` to get early updates.${list}`
    }

    if (asksDsa) {
      const dsaLive = findPublishedMatch(/dsa|algorithm/i)
      if (dsaLive) {
        const feeLine = dsaLive.price_visible ? `\n- Fee: **${dsaLive.fee_label}**` : ""
        return `For coding interviews & problem solving, go with **${dsaLive.title}**! 💪\n\n- Duration: ${dsaLive.duration_label} (${dsaLive.batch_mode})${feeLine}\n\nSee full details on \`/courses/${dsaLive.slug}\`.`
      }
      const fallbackLive = publishedPrograms.slice(0, 3)
      const list = fallbackLive.length
        ? `\n\nRight now, you can explore these published cohorts:\n${formatCourseSuggestionList(fallbackLive)}`
        : ""
      return `Our **DSA with Python, Java & C** track is **coming soon**! 🚀 Drop your interest on \`/enquiry\` so our team notifies you first.${list}`
    }

    if (asksDataMl) {
      const dsmlLive = findPublishedMatch(/data science|machine learning/i)
      if (dsmlLive) {
        const feeLine = dsmlLive.price_visible ? `\n- Fee: **${dsmlLive.fee_label}**` : ""
        return `Awesome pick! **${dsmlLive.title}** fits your goal:\n\n- Duration: ${dsmlLive.duration_label} (${dsmlLive.batch_mode})${feeLine}`
      }
      const dataLive = publishedPrograms.filter((p) =>
        /data-analyst|data-engineer/i.test(p.slug) ||
        /data/i.test(p.category)
      )
      if (dataLive.length) {
        return `Great choice! 😊 Here are our live Data cohorts ready right now (and **Data Science & Machine Learning** is coming soon on \`/enquiry\`):\n\n${formatCourseSuggestionList(dataLive)}\n\nVisit \`/courses\` to compare or \`/enquiry\` for guidance!`
      }
    }

    if (asksWebOrCoding) {
      const mernLive = findPublishedMatch(/full-stack-mern|\bmern\b/i)
      const pyLive = findPublishedMatch(/full-stack-python/i)
      if (asksMern && mernLive) {
        const feeLine = mernLive.price_visible ? `\n- **Fee:** ${mernLive.fee_label}` : ""
        return `For JavaScript end-to-end web apps, check out **${mernLive.title}**! 💻\n\n- **Duration:** ${mernLive.duration_label} (${mernLive.batch_mode})${feeLine}\n\nSee the full roadmap on \`/courses/${mernLive.slug}\` or chat on \`/enquiry\`!`
      }
      if (asksPythonFs && pyLive) {
        const feeLine = pyLive.price_visible ? `\n- **Fee:** ${pyLive.fee_label}` : ""
        return `For React + Python backend roles (Flask, Django & FastAPI), check out **${pyLive.title}**! 💻\n\n- **Duration:** ${pyLive.duration_label} (${pyLive.batch_mode})${feeLine}\n\nSee the full roadmap on \`/courses/${pyLive.slug}\` or chat on \`/enquiry\`!`
      }
      const fsMatches = [mernLive, pyLive].filter(Boolean) as BotProgram[]
      if (fsMatches.length > 0) {
        return `For web & full-stack roles, we offer two dedicated 6-month tracks! 💻\n\n${formatCourseSuggestionList(fsMatches)}\n\nCompare both on \`/courses?track=full-stack\` or ask us on \`/enquiry\`!`
      }
    }
  }

  // Fees / pricing / duration / course catalog query (English, Hinglish & Hindi)
  if (
    /(course|program|curriculum|fee|fees|cost|price|pricing|duration|batch|mentor|admission|enroll|track|suggest|recommend|syllabus|कोर्स|फीस|प्रोग्राम|बैच|सिलेबस|सीखना)/.test(
      lower
    )
  ) {
    if (publishedPrograms.length) {
      return hindi
        ? `Yeh rahe hamare live **InternAcademy** courses! 😊\n\n${formatCourseSuggestionList(publishedPrograms)}\n\nAap \`/courses\` par details dekh sakte ho ya \`/enquiry\` par counsellor se baat kar sakte ho!`
        : `Here are our currently open **InternAcademy** courses! 😊\n\n${formatCourseSuggestionList(publishedPrograms)}\n\nTell me your career goal, or head to \`/courses\` and \`/enquiry\` for personalized guidance!`
    }
    return "You can check the course page (`/courses`) or enquiry form (`/enquiry`) for current fees and open cohorts! 😊"
  }

  // Internships / jobs
  if (/(internship|internships|job|jobs|placement|career|hiring|इंटर्नशिप|नौकरी|करियर|प्लेसमेंट)/.test(lower)) {
    return hindi
      ? `Internships aur jobs ke liye hamara **Jobs Portal** (\`/jobs\`) zaroor dekhein! 🚀\n\nCohort training ke saath real project portfolios aur mentor guidance bhi milti hai. Personalized guidance ke liye \`/enquiry\` bharein!`
      : `Looking for internships or placements? 🚀 Check out open roles on \`/jobs\` or pair real project experience with one of our cohorts on \`/courses\`!\n\nYou can also talk to a counsellor on \`/enquiry\`.`
  }

  // Counsellor / enquiry / guidance
  if (/(counsellor|counselor|talk|call|contact|support|help|guidance)/.test(lower)) {
    return `I'd love to connect you with a human mentor! 😊 Fill out a quick form on \`/enquiry\` and our counsellor will help you pick the right track, batch, and fee plan.`
  }

  // Unknown / off-topic (NO hard refusal!)
  return hindi
    ? `Uhh ahh, sorry — mujhe iska exact jawab nahi pata 😅 Lekin main aapko **InternAcademy courses, fees, ya internships** choose karne mein madad kar sakta hoon!\n\nInmein se kuch try karein:\n- **Course suggest karein** (\`/courses\`)\n- **Fees ya syllabus check karein**\n- **Counsellor se baat karein** (\`/enquiry\`)`
    : `Uhh ahh, sorry, I don't know that one 😅 but I can help you pick a course or tell you about InternAcademy programs, internships and fees!\n\nWant to try one of these?\n- **Suggest a course** for your goal\n- **Check fees & durations** on \`/courses\`\n- **Explore internships** on \`/jobs\` or **talk to a counsellor** (\`/enquiry\`)`
}

export function sanitizeBotAnswer(raw: string): string {
  return raw
    .trim()
    .replace(/^(?:assistant|internbot)\s*:\s*/i, "")
    .trim()
}

function getGroqApiKeys(): string[] {
  const keys: string[] = []
  const single = process.env.GROQ_API_KEY?.trim()
  if (single) keys.push(single)
  const multi = process.env.GROQ_API_KEYS?.trim()
  if (multi) {
    for (const part of multi.split(",")) {
      const k = part.trim()
      if (k && !keys.includes(k)) keys.push(k)
    }
  }
  return keys
}

function getGroqModels(): string[] {
  const primary = process.env.GROQ_MODEL?.trim() || "llama-3.3-70b-versatile"
  const secondary =
    process.env.GROQ_FALLBACK_MODEL?.trim() || "llama-3.1-8b-instant"
  const candidates = [primary, secondary]
  if (!process.env.GROQ_MODEL?.trim()) {
    candidates.push("openai/gpt-oss-20b", "openai/gpt-oss-120b")
  }
  return Array.from(new Set(candidates))
}

const GROQ_ENDPOINT = "https://api.groq.com/openai/v1/chat/completions"
const GROQ_TIMEOUT_MS = 8_000

export async function callGroqChat(
  messages: ReturnType<typeof buildInternBotPrompt>
): Promise<string | null> {
  const keys = getGroqApiKeys()
  if (!keys.length) return null

  const models = getGroqModels()

  for (let keyIdx = 0; keyIdx < keys.length; keyIdx++) {
    const apiKey = keys[keyIdx]

    for (const model of models) {
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), GROQ_TIMEOUT_MS)

      try {
        const res = await fetch(GROQ_ENDPOINT, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model,
            messages,
            temperature: 0.4,
            max_tokens: 500,
          }),
          signal: controller.signal,
        })

        if (res.status === 401 || res.status === 403) {
          console.warn(
            `Groq key #${keyIdx + 1} unauthorized (${res.status}); trying next key.`
          )
          break
        }

        if (res.status === 429) {
          const retryAfterRaw = res.headers.get("retry-after")
          const retrySec = retryAfterRaw ? Number(retryAfterRaw) : NaN
          if (Number.isFinite(retrySec) && retrySec > 0 && retrySec <= 2) {
            await new Promise((r) => setTimeout(r, retrySec * 1000))
          } else {
            console.warn(
              `Groq rate limited (429) on model '${model}'; moving on.`
            )
            continue
          }

          // Retry once after short <=2s Retry-After
          const retryController = new AbortController()
          const retryTimer = setTimeout(
            () => retryController.abort(),
            GROQ_TIMEOUT_MS
          )
          try {
            const retryRes = await fetch(GROQ_ENDPOINT, {
              method: "POST",
              headers: {
                Authorization: `Bearer ${apiKey}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                model,
                messages,
                temperature: 0.4,
                max_tokens: 500,
              }),
              signal: retryController.signal,
            })
            if (!retryRes.ok) {
              console.warn(
                `Groq retry HTTP ${retryRes.status} on model '${model}'.`
              )
              continue
            }
            const retryJson = await retryRes.json()
            const cleaned = sanitizeBotAnswer(
              String(retryJson?.choices?.[0]?.message?.content || "")
            )
            if (cleaned) return cleaned
          } finally {
            clearTimeout(retryTimer)
          }
          continue
        }

        if (!res.ok) {
          console.warn(
            `Groq HTTP ${res.status} on model '${model}'; trying next fallback.`
          )
          continue
        }

        const data = await res.json()
        const cleaned = sanitizeBotAnswer(
          String(data?.choices?.[0]?.message?.content || "")
        )
        if (cleaned) return cleaned
      } catch (err) {
        const reason =
          err instanceof Error && err.name === "AbortError"
            ? "timeout (8s)"
            : err instanceof Error
            ? err.message
            : "network error"
        console.warn(`Groq attempt failed on model '${model}': ${reason}`)
      } finally {
        clearTimeout(timer)
      }
    }
  }

  return null
}
