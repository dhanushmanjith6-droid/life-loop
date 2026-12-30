import { describe, expect, it } from "vitest";
import {
  decryptSensitivePayload,
  encryptSensitivePayload,
  hashPassword,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
} from "@/lib/security/crypto";

describe("LIFELOOP Security & Crypto Module", () => {
  it("encrypts and decrypts sensitive financial payloads with AES-256-GCM", () => {
    const financial = {
      currency: "USD",
      monthlyIncome: 6200,
      monthlyExpenses: 3100,
      currentSavings: 18500,
      monthlySavingsTarget: 1500,
      debtTotal: 4200,
      financialNotes: "Emergency fund held in high-yield account.",
    };

    const encryptedA = encryptSensitivePayload(financial);
    const encryptedB = encryptSensitivePayload(financial);

    // Random IV ensures identical plaintext produces distinct ciphertexts
    expect(encryptedA).not.toEqual(encryptedB);
    expect(encryptedA.startsWith("llenc:v1:")).toBe(true);
    expect(encryptedA).not.toContain("18500");
    expect(encryptedA).not.toContain("Emergency fund");

    const decrypted = decryptSensitivePayload<typeof financial>(encryptedA);
    expect(decrypted).toEqual(financial);
  });

  it("rejects tampered AES-256-GCM ciphertexts", () => {
    const encrypted = encryptSensitivePayload({ secretSavings: 99000 });
    const parts = encrypted.split(".");
    const tamperedData = Buffer.from("tampered-ciphertext").toString("base64");
    const tampered = `${parts[0]}.${parts[1]}.${tamperedData}`;

    expect(() => decryptSensitivePayload(tampered)).toThrow();
  });

  it("hashes and verifies passwords using salted scrypt", () => {
    const hash = hashPassword("StrongPass!2026");
    expect(hash.startsWith("scrypt:")).toBe(true);
    expect(verifyPassword("StrongPass!2026", hash)).toBe(true);
    expect(verifyPassword("WrongPass!2026", hash)).toBe(false);
  });

  it("signs, verifies, and enforces expiry on session tokens", () => {
    const validToken = signSessionToken({
      userId: "user-123",
      email: "alex@example.com",
      exp: Date.now() + 60_000,
    });
    const decoded = verifySessionToken(validToken);
    expect(decoded?.userId).toBe("user-123");
    expect(decoded?.email).toBe("alex@example.com");

    // Tampered signature must fail
    expect(verifySessionToken(`${validToken}x`)).toBeNull();

    // Expired token must fail
    const expiredToken = signSessionToken({
      userId: "user-123",
      email: "alex@example.com",
      exp: Date.now() - 1_000,
    });
    expect(verifySessionToken(expiredToken)).toBeNull();
  });
});
