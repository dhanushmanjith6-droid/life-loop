import crypto from "node:crypto";
import { requireUser } from "@/lib/auth/session";
import {
  createMilestone,
  getOrCreateLifeProfile,
  listOpportunityBookmarks,
  listSimulations,
  saveOpportunityBookmark,
} from "@/lib/db/repository";
import { handleApiError, okJson } from "@/lib/http/response";
import {
  fetchConnectedOpportunityFeed,
  scoreOpportunitiesForProfile,
} from "@/lib/intelligence/opportunity-radar";
import { createOpportunityBookmarkSchema } from "@/lib/validation/schemas";

export async function GET(request: Request) {
  try {
    const user = await requireUser();
    const { searchParams } = new URL(request.url);
    const feedUrl = searchParams.get("feedUrl")?.trim() || null;

    const [profile, simulations, bookmarks] = await Promise.all([
      getOrCreateLifeProfile(user.id, user.displayName),
      listSimulations(user.id),
      listOpportunityBookmarks(user.id),
    ]);

    let externalItems: Awaited<ReturnType<typeof fetchConnectedOpportunityFeed>> = [];
    let feedWarning: string | null = null;
    if (feedUrl) {
      try {
        externalItems = await fetchConnectedOpportunityFeed(feedUrl);
      } catch (err) {
        feedWarning =
          err instanceof Error ? err.message : "Could not read connected feed.";
      }
    }

    const opportunities = scoreOpportunitiesForProfile({
      profile,
      simulations,
      bookmarks,
      externalItems,
      feedUrl,
    });

    return okJson({ opportunities, bookmarks, feedWarning });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const body = await request.json();
    const parsed = createOpportunityBookmarkSchema.parse(body);
    const now = new Date().toISOString();

    const bookmark = await saveOpportunityBookmark({
      id: crypto.randomUUID(),
      userId: user.id,
      externalId: parsed.externalId,
      title: parsed.title,
      provider: parsed.provider,
      category: parsed.category,
      url: parsed.url,
      summary: parsed.summary,
      estimatedCost: parsed.estimatedCost,
      timeCommitment: parsed.timeCommitment,
      matchedSkills: parsed.matchedSkills,
      relevanceScore: parsed.relevanceScore,
      status: parsed.status,
      sourceFeedUrl: parsed.sourceFeedUrl ?? null,
      createdAt: now,
    });

    if (parsed.addAsMilestone) {
      await createMilestone({
        id: crypto.randomUUID(),
        userId: user.id,
        title: `Opportunity: ${parsed.title.slice(0, 120)}`,
        category: parsed.category === "learning" ? "learning" : "goal",
        status: "planned",
        progressPercent: 5,
        targetDate: null,
        completedAt: null,
        notes: `${parsed.provider} (${parsed.estimatedCost}) — ${parsed.url}`,
        createdAt: now,
        updatedAt: now,
      });
    }

    return okJson({ bookmark }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
