import crypto from "node:crypto";
import { cookies } from "next/headers";
import type { AuthUser } from "@/types/lifeloop";
import {
  hashPassword,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
} from "@/lib/security/crypto";
import { getStorageMode, isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { mutateLocalDb, readLocalDb } from "@/lib/db/local-store";
import {
  getOrCreateLifeProfile,
  getOrCreatePrivacySettings,
  purgeAllUserData,
} from "@/lib/db/repository";

const SESSION_COOKIE_NAME = "lifeloop_session";
const SESSION_DURATION_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

export class AuthError extends Error {
  status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.name = "AuthError";
    this.status = status;
  }
}

async function setLocalSessionCookie(userId: string, email: string) {
  const token = signSessionToken({
    userId,
    email,
    exp: Date.now() + SESSION_DURATION_MS,
  });
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: Math.floor(SESSION_DURATION_MS / 1000),
  });
}

async function clearLocalSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return null;
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();
    if (error || !user) return null;
    return {
      id: user.id,
      email: user.email ?? "",
      displayName:
        (user.user_metadata?.display_name as string | undefined) ||
        user.email?.split("@")[0] ||
        "Explorer",
      createdAt: user.created_at,
      storageMode: "supabase",
    };
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  const payload = verifySessionToken(token);
  if (!payload) return null;

  const db = readLocalDb();
  const record = db.users.find((u) => u.id === payload.userId);
  if (!record) return null;

  return {
    id: record.id,
    email: record.email,
    displayName: record.displayName,
    createdAt: record.createdAt,
    storageMode: "local-dev",
  };
}

export async function requireUser(): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) {
    throw new AuthError("Authentication required. Please sign in.", 401);
  }
  return user;
}

export async function registerUser(params: {
  displayName: string;
  email: string;
  password: string;
}): Promise<AuthUser> {
  const normalizedEmail = params.email.trim().toLowerCase();

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new AuthError("Supabase auth unavailable.", 500);

    const { data, error } = await supabase.auth.signUp({
      email: normalizedEmail,
      password: params.password,
      options: {
        data: { display_name: params.displayName.trim() },
      },
    });
    if (error || !data.user) {
      throw new AuthError(
        error?.message || "Unable to register account.",
        400
      );
    }

    await Promise.all([
      getOrCreateLifeProfile(data.user.id, params.displayName.trim()),
      getOrCreatePrivacySettings(data.user.id),
    ]);

    return {
      id: data.user.id,
      email: data.user.email ?? normalizedEmail,
      displayName: params.displayName.trim(),
      createdAt: data.user.created_at,
      storageMode: "supabase",
    };
  }

  // Local development registration
  const db = readLocalDb();
  const exists = db.users.some((u) => u.email === normalizedEmail);
  if (exists) {
    throw new AuthError("An account with this email already exists.", 409);
  }

  const now = new Date().toISOString();
  const userId = crypto.randomUUID();
  mutateLocalDb((store) => {
    store.users.push({
      id: userId,
      email: normalizedEmail,
      displayName: params.displayName.trim(),
      passwordHash: hashPassword(params.password),
      createdAt: now,
    });
  });

  await Promise.all([
    getOrCreateLifeProfile(userId, params.displayName.trim()),
    getOrCreatePrivacySettings(userId),
  ]);
  await setLocalSessionCookie(userId, normalizedEmail);

  return {
    id: userId,
    email: normalizedEmail,
    displayName: params.displayName.trim(),
    createdAt: now,
    storageMode: getStorageMode(),
  };
}

export async function loginUser(params: {
  email: string;
  password: string;
}): Promise<AuthUser> {
  const normalizedEmail = params.email.trim().toLowerCase();

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new AuthError("Supabase auth unavailable.", 500);

    const { data, error } = await supabase.auth.signInWithPassword({
      email: normalizedEmail,
      password: params.password,
    });
    if (error || !data.user) {
      throw new AuthError("Invalid email or password.", 401);
    }

    const displayName =
      (data.user.user_metadata?.display_name as string | undefined) ||
      normalizedEmail.split("@")[0];
    await getOrCreateLifeProfile(data.user.id, displayName);

    return {
      id: data.user.id,
      email: data.user.email ?? normalizedEmail,
      displayName,
      createdAt: data.user.created_at,
      storageMode: "supabase",
    };
  }

  const db = readLocalDb();
  const user = db.users.find((u) => u.email === normalizedEmail);
  if (!user || !verifyPassword(params.password, user.passwordHash)) {
    throw new AuthError("Invalid email or password.", 401);
  }

  await setLocalSessionCookie(user.id, user.email);
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    createdAt: user.createdAt,
    storageMode: "local-dev",
  };
}

export async function logoutUser(): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (supabase) await supabase.auth.signOut();
  }
  await clearLocalSessionCookie();
}

export async function deleteAccountAndAllData(userId: string): Promise<void> {
  await purgeAllUserData(userId);
  await logoutUser();
}
