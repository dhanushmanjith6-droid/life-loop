import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DisclaimerBanner } from "@/components/ui/DisclaimerBanner";
import { LandingHero } from "@/components/landing/LandingHero";

describe("LIFELOOP UI Components", () => {
  it("renders epistemic non-prediction disclaimer and clearly labels Development Mode", () => {
    const html = renderToStaticMarkup(<DisclaimerBanner aiMode="development" />);
    expect(html).toContain("Possibility Simulation, Not Prediction");
    expect(html).toContain("Development Mode Engine");
  });

  it("renders the Landing Page hero with official tagline and interactive 3-scenario preview", () => {
    const html = renderToStaticMarkup(<LandingHero />);
    expect(html).toContain("Explore Your Possibilities.");
    expect(html).toContain("Design Your Future.");
    expect(html).toContain("Scenario A");
    expect(html).toContain("Scenario B");
    expect(html).toContain("Scenario C");
    expect(html).toContain("AES-256-GCM");
  });
});
