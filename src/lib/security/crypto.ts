import crypto from "node:crypto";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;
const PAYLOAD_PREFIX = "llenc:v1:";

let cachedKey: Buffer | null = null;

function resolveEncryptionKey(): Buffer {
  if (cachedKey) return cachedKey;

  const rawSecret = process.env.ENCRYPTION_SECRET?.trim();
  if (rawSecret) {
    // Support either 64-char hex (32 bytes) or arbitrary passphrase derived via scrypt/sha256
    if (/^[0-9a-fA-F]{64}$/.test(rawSecret)) {
      cachedKey = Buffer.from(rawSecret, "hex");
      return cachedKey;
    }
    cachedKey = crypto.createHash("sha256").update(rawSecret).digest();
    return cachedKey;
  }

  // Deterministic development-only fallback key so local dev data remains readable across restarts.
  // Production deployments MUST configure ENCRYPTION_SECRET.
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "ENCRYPTION_SECRET must be configured in production to encrypt sensitive user data."
    );
  }
  cachedKey = crypto
    .createHash("sha256")
    .update("lifeloop-local-development-encryption-key-do-not-use-in-prod")
    .digest();
  return cachedKey;
}

export function isProductionEncryptionKeyConfigured(): boolean {
  return Boolean(process.env.ENCRYPTION_SECRET?.trim());
}

/**
 * Encrypts a JSON-serializable object using AES-256-GCM with a fresh random 12-byte IV.
 * Output format: `llenc:v1:<iv_b64>.<tag_b64>.<ciphertext_b64>`
 */
export function encryptSensitivePayload<T>(data: T): string {
  const key = resolveEncryptionKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv, {
    authTagLength: AUTH_TAG_LENGTH,
  });

  const plaintext = JSON.stringify(data);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return `${PAYLOAD_PREFIX}${iv.toString("base64")}.${authTag.toString("base64")}.${encrypted.toString("base64")}`;
}

/**
 * Decrypts a payload created by `encryptSensitivePayload`.
 * Throws if tampered with or malformed.
 */
export function decryptSensitivePayload<T>(encoded: string): T {
  if (!encoded.startsWith(PAYLOAD_PREFIX)) {
    throw new Error("Invalid encrypted payload prefix.");
  }

  const parts = encoded.slice(PAYLOAD_PREFIX.length).split(".");
  if (parts.length !== 3) {
    throw new Error("Malformed encrypted payload structure.");
  }

  const [ivB64, tagB64, dataB64] = parts;
  const iv = Buffer.from(ivB64, "base64");
  const authTag = Buffer.from(tagB64, "base64");
  const ciphertext = Buffer.from(dataB64, "base64");

  if (iv.length !== IV_LENGTH || authTag.length !== AUTH_TAG_LENGTH) {
    throw new Error("Invalid IV or authentication tag length.");
  }

  const key = resolveEncryptionKey();
  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv, {
    authTagLength: AUTH_TAG_LENGTH,
  });
  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]);

  return JSON.parse(decrypted.toString("utf8")) as T;
}

/**
 * Hashes passwords with Node scrypt + random 16-byte salt (used for local dev auth mode).
 */
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, hashHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hashHex, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

/**
 * Signs and verifies stateless HMAC-SHA256 session tokens for local dev auth mode.
 */
function resolveSessionSecret(): string {
  const secret = process.env.SESSION_SECRET?.trim();
  if (secret) return secret;
  if (process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET must be set in production.");
  }
  return "lifeloop-local-dev-session-secret-change-in-production";
}

export interface SignedSessionPayload {
  userId: string;
  email: string;
  exp: number;
}

export function signSessionToken(payload: SignedSessionPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sig = crypto
    .createHmac("sha256", resolveSessionSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): SignedSessionPayload | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", resolveSessionSecret())
    .update(encoded)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (
    sigBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(sigBuf, expectedBuf)
  ) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as SignedSessionPayload;
    if (!parsed.userId || !parsed.email || Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}
