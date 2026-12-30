import type {
  LifeProfile,
  OpportunityBookmark,
  OpportunityItem,
  Simulation,
} from "@/types/lifeloop";

interface CuratedOpportunity {
  externalId: string;
  title: string;
  provider: string;
  category: OpportunityItem["category"];
  url: string;
  summary: string;
  estimatedCost: string;
  timeCommitment: string;
  tags: string[];
  minBudgetUsd: number;
}

const CURATED_OPPORTUNITIES: CuratedOpportunity[] = [
  {
    externalId: "curated-fullstack-open",
    title: "Full Stack Open — Modern TypeScript, React, APIs & Testing",
    provider: "University of Helsinki",
    category: "learning",
    url: "https://fullstackopen.com/en/",
    summary:
      "Production-grade, university-backed curriculum covering React, Node.js, TypeScript, GraphQL, relational databases, and CI/CD—ideal for a 6-month programming track.",
    estimatedCost: "Free",
    timeCommitment: "10–15 hrs/wk",
    tags: ["programming", "typescript", "javascript", "react", "web", "software", "coding", "sql", "full-stack"],
    minBudgetUsd: 0,
  },
  {
    externalId: "curated-cs50-ai",
    title: "CS50's Introduction to Artificial Intelligence with Python",
    provider: "Harvard OpenCourseWare",
    category: "learning",
    url: "https://cs50.harvard.edu/ai/",
    summary:
      "Hands-on foundations in search, probabilistic reasoning, optimization, and machine learning with real Python coding projects.",
    estimatedCost: "Free (Optional Certificate)",
    timeCommitment: "8–12 hrs/wk",
    tags: ["ai", "python", "programming", "machine learning", "data", "coding", "engineering"],
    minBudgetUsd: 0,
  },
  {
    externalId: "curated-oss-fellowship",
    title: "Open-Source Production Contribution & Portfolio Sprint",
    provider: "Good First Issue / GitHub Ecosystem",
    category: "career",
    url: "https://goodfirstissue.dev/",
    summary:
      "Build verifiable engineering proof-of-work by shipping pull requests, bug fixes, and documentation to real open-source codebases.",
    estimatedCost: "Free",
    timeCommitment: "5–8 hrs/wk",
    tags: ["git", "programming", "coding", "software", "career", "portfolio", "remote", "freelance"],
    minBudgetUsd: 0,
  },
  {
    externalId: "curated-public-policy-fellowship",
    title: "Public Policy & Civil Governance Analytical Track",
    provider: "NPTEL / Swayam & Open Policy Institutes",
    category: "learning",
    url: "https://swayam.gov.in/",
    summary:
      "Structured economics, governance, quantitative reasoning, and public administration modules complementing government exam preparation.",
    estimatedCost: "Free / Low Exam Fee",
    timeCommitment: "6–10 hrs/wk",
    tags: ["government", "exam", "policy", "aptitude", "economics", "public", "reasoning"],
    minBudgetUsd: 0,
  },
  {
    externalId: "curated-indie-micro-saas",
    title: "Customer Discovery & Bootstrapped Micro-Business Playbook",
    provider: "Y Combinator Startup School (Free)",
    category: "career",
    url: "https://www.startupschool.org/",
    summary:
      "Structured weekly curriculum, founder matching, and customer validation milestones for de-risked business launches without external debt.",
    estimatedCost: "Free",
    timeCommitment: "4–8 hrs/wk",
    tags: ["business", "startup", "founder", "product", "sales", "freelancing", "entrepreneur"],
    minBudgetUsd: 0,
  },
  {
    externalId: "curated-freelance-positioning",
    title: "Part-Time Technical & Design Freelance Launchpad",
    provider: "Independent Consulting Playbook",
    category: "freelance",
    url: "https://www.contra.com/",
    summary:
      "Commission-free independent portfolio network suited for testing evening/weekend client delivery before leaving a full-time anchor.",
    estimatedCost: "Free",
    timeCommitment: "6–12 hrs/wk",
    tags: ["freelancing", "freelance", "design", "writing", "coding", "remote", "client", "income"],
    minBudgetUsd: 0,
  },
  {
    externalId: "curated-global-scholarships",
    title: "Global Graduate Fellowships & Tuition-Free European Masters Directory",
    provider: "DAAD & Erasmus Mundus Catalog",
    category: "grant",
    url: "https://www.daad.de/en/",
    summary:
      "Search funded graduate scholarships, tuition-free English-taught programs, and international research grants to cut study-abroad debt.",
    estimatedCost: "Free to Apply / Funded",
    timeCommitment: "5–8 hrs/wk prep",
    tags: ["study abroad", "abroad", "masters", "education", "scholarship", "relocation", "university", "degree"],
    minBudgetUsd: 0,
  },
  {
    externalId: "curated-financial-runway",
    title: "Personal Cashflow & Index-Investing Literacy Track",
    provider: "Bogleheads & Open Personal Finance Wiki",
    category: "goal",
    url: "https://www.bogleheads.org/wiki/Getting_started",
    summary:
      "Evidence-based savings automation, emergency runway sizing, and low-cost long-term asset allocation principles.",
    estimatedCost: "Free",
    timeCommitment: "2–3 hrs/wk",
    tags: ["finance", "savings", "money", "invest", "runway", "debt", "budget", "financial"],
    minBudgetUsd: 0,
  },
  {
    externalId: "curated-communication-toastmasters",
    title: "Structured Speaking & Technical Storytelling Practice Circles",
    provider: "Local & Virtual Speaking Communities",
    category: "community",
    url: "https://www.toastmasters.org/",
    summary:
      "Weekly live feedback on concise executive communication, interview storytelling, and stage poise.",
    estimatedCost: "$60–$120 / 6 months",
    timeCommitment: "2 hrs/wk",
    tags: ["communication", "speaking", "interview", "leadership", "networking", "career"],
    minBudgetUsd: 60,
  },
];

function tokenizeProfileSignals(
  profile: LifeProfile,
  simulations: Simulation[]
): Set<string> {
  const raw = [
    profile.currentSituation,
    profile.careerSummary,
    profile.financialGoalSummary,
    ...profile.careerInterests,
    ...profile.interests,
    ...profile.personalAmbitions,
    ...profile.skills.map((s) => s.name),
    ...profile.personalGoals.map((g) => g.title),
    ...simulations.slice(0, 4).flatMap((s) => [s.title, s.question, s.category]),
  ]
    .join(" ")
    .toLowerCase();

  const words = raw.split(/[^a-z0-9+-]+/).filter((w) => w.length >= 3);
  return new Set(words);
}

function isSafePublicHttpsUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host.startsWith("127.") ||
      host.startsWith("10.") ||
      host.startsWith("192.168.") ||
      host.startsWith("169.254.") ||
      host === "::1" ||
      host.endsWith(".local") ||
      host.endsWith(".internal")
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Safely parses connected public RSS/Atom or JSON opportunity feeds.
 */
export async function fetchConnectedOpportunityFeed(
  feedUrl: string
): Promise<CuratedOpportunity[]> {
  if (!isSafePublicHttpsUrl(feedUrl)) {
    throw new Error(
      "Connected feed URL must be a valid public https:// address."
    );
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(feedUrl, {
      signal: controller.signal,
      headers: { Accept: "application/json, application/rss+xml, application/xml, text/xml" },
    });
    if (!res.ok) {
      throw new Error(`Feed returned HTTP ${res.status}`);
    }
    const text = await res.text();
    const trimmed = text.trim();

    if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
      const parsed = JSON.parse(trimmed) as unknown;
      const arr = Array.isArray(parsed)
        ? parsed
        : Array.isArray((parsed as { items?: unknown[] }).items)
          ? (parsed as { items: unknown[] }).items
          : [];
      return arr.slice(0, 8).map((item, idx) => {
        const obj = (item ?? {}) as Record<string, unknown>;
        const title = String(obj.title ?? `Opportunity #${idx + 1}`).slice(0, 140);
        const url = String(obj.url ?? obj.link ?? feedUrl);
        const summary = String(obj.summary ?? obj.description ?? "").slice(0, 320);
        return {
          externalId: `feed-${Buffer.from(title).toString("base64url").slice(0, 24)}`,
          title,
          provider: new URL(feedUrl).hostname,
          category: "career",
          url,
          summary: summary || "External connected opportunity item.",
          estimatedCost: String(obj.cost ?? "Check source"),
          timeCommitment: String(obj.timeCommitment ?? "Flexible"),
          tags: title
            .toLowerCase()
            .split(/[^a-z0-9]+/)
            .filter((w) => w.length >= 3),
          minBudgetUsd: 0,
        };
      });
    }

    // Lightweight RSS / Atom <item> or <entry> extraction
    const items: CuratedOpportunity[] = [];
    const blockRegex = /<(?:item|entry)[\s>]([\s\S]*?)<\/(?:item|entry)>/gi;
    let match: RegExpExecArray | null;
    while ((match = blockRegex.exec(trimmed)) !== null && items.length < 8) {
      const block = match[1];
      const titleMatch = block.match(/<title[^>]*>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/i);
      const linkMatch =
        block.match(/<link[^>]*href="([^"]+)"/i) ||
        block.match(/<link[^>]*>([\s\S]*?)<\/link>/i);
      const descMatch = block.match(
        /<(?:description|summary)[^>]*>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/(?:description|summary)>/i
      );
      const title = (titleMatch?.[1] ?? "Connected Opportunity")
        .replace(/<[^>]+>/g, "")
        .trim()
        .slice(0, 140);
      const url = (linkMatch?.[1] ?? feedUrl).trim();
      const summary = (descMatch?.[1] ?? "")
        .replace(/<[^>]+>/g, "")
        .trim()
        .slice(0, 280);

      items.push({
        externalId: `rss-${Buffer.from(title).toString("base64url").slice(0, 24)}`,
        title,
        provider: new URL(feedUrl).hostname,
        category: "learning",
        url,
        summary: summary || "Sourced from your connected RSS/Atom opportunity feed.",
        estimatedCost: "Check source",
        timeCommitment: "Flexible",
        tags: title
          .toLowerCase()
          .split(/[^a-z0-9]+/)
          .filter((w) => w.length >= 3),
        minBudgetUsd: 0,
      });
    }
    return items;
  } finally {
    clearTimeout(timer);
  }
}

export function scoreOpportunitiesForProfile(params: {
  profile: LifeProfile;
  simulations: Simulation[];
  bookmarks: OpportunityBookmark[];
  externalItems?: CuratedOpportunity[];
  feedUrl?: string | null;
}): OpportunityItem[] {
  const signalSet = tokenizeProfileSignals(params.profile, params.simulations);
  const bookmarkMap = new Map(
    params.bookmarks.map((b) => [b.externalId, b])
  );

  const combined: Array<{ item: CuratedOpportunity; source: "curated" | "connected_feed" }> = [
    ...(params.externalItems ?? []).map((item) => ({
      item,
      source: "connected_feed" as const,
    })),
    ...CURATED_OPPORTUNITIES.map((item) => ({
      item,
      source: "curated" as const,
    })),
  ];

  const scored: OpportunityItem[] = combined.map(({ item, source }) => {
    const matchedTags = item.tags.filter((tag) => {
      if (signalSet.has(tag)) return true;
      for (const word of signalSet) {
        if (word.includes(tag) || tag.includes(word)) return true;
      }
      return false;
    });

    const uniqueMatches = Array.from(new Set(matchedTags)).slice(0, 5);
    const budgetBonus =
      item.minBudgetUsd === 0 ||
      params.profile.financial.currentSavings >= item.minBudgetUsd * 3
        ? 10
        : 0;
    const relevanceScore = Math.min(
      98,
      Math.max(48, 52 + uniqueMatches.length * 11 + budgetBonus)
    );
    const bookmark = bookmarkMap.get(item.externalId);

    const matchReason =
      uniqueMatches.length > 0
        ? `Matches your Life Twin & simulation signals: ${uniqueMatches.join(", ")}.`
        : "High-leverage foundational opportunity aligned with general life-design goals.";

    return {
      id: bookmark?.id ?? item.externalId,
      externalId: item.externalId,
      title: item.title,
      provider: item.provider,
      category: item.category,
      url: item.url,
      summary: item.summary,
      estimatedCost: item.estimatedCost,
      timeCommitment: item.timeCommitment,
      matchedSkills: uniqueMatches,
      relevanceScore,
      matchReason,
      sourceType: source,
      sourceFeedUrl: source === "connected_feed" ? params.feedUrl ?? null : null,
      bookmarkStatus: bookmark?.status ?? null,
      bookmarkId: bookmark?.id ?? null,
    };
  });

  return scored.sort((a, b) => b.relevanceScore - a.relevanceScore);
}
