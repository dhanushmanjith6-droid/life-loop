import { describe, expect, it } from "vitest";
import {
  createSimulationSchema,
  deleteAccountSchema,
  registerSchema,
} from "@/lib/validation/schemas";

describe("Input Validation Schemas", () => {
  it("validates registration inputs and rejects weak passwords", () => {
    expect(
      registerSchema.safeParse({
        displayName: "Maya Lin",
        email: "maya@example.com",
        password: "short",
      }).success
    ).toBe(false);

    expect(
      registerSchema.safeParse({
        displayName: "Maya Lin",
        email: "not-an-email",
        password: "LongEnoughPassword1!",
      }).success
    ).toBe(false);

    expect(
      registerSchema.safeParse({
        displayName: "Maya Lin",
        email: "maya@example.com",
        password: "LongEnoughPassword1!",
      }).success
    ).toBe(true);
  });

  it("enforces minimum question length for What-If simulations", () => {
    expect(
      createSimulationSchema.safeParse({
        question: "Too short",
      }).success
    ).toBe(false);

    expect(
      createSimulationSchema.safeParse({
        question: "What if I start freelancing part-time for 6 months?",
        category: "freelancing",
        variables: {
          horizonMonths: 12,
          weeklyHours: 14,
          budgetAmount: 500,
          riskAppetite: "moderate",
          safetyNetMonths: 4,
          intensity: "balanced",
        },
      }).success
    ).toBe(true);
  });

  it("requires exact confirmation phrase before permanent account deletion", () => {
    expect(
      deleteAccountSchema.safeParse({ confirmationPhrase: "delete" }).success
    ).toBe(false);
    expect(
      deleteAccountSchema.safeParse({
        confirmationPhrase: "DELETE MY LIFELOOP DATA",
      }).success
    ).toBe(true);
  });
});
