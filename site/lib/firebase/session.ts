import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { firebaseAuth } from "@/lib/firebase/admin";
import {
  FIREBASE_SESSION_COOKIE,
  FIREBASE_SESSION_DAYS,
  getFirebaseWebApiKey,
} from "@/lib/firebase/env";

export type AdminRole = "owner" | "estimator";

export type AdminSessionUser = {
  uid: string;
  email: string;
  role: AdminRole;
};

function parseEmails(value: string | undefined): string[] {
  if (!value) return [];
  return value
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

const ADMIN_EMAILS = Array.from(
  new Set([
    ...parseEmails(process.env.ADMIN_EMAILS),
    ...parseEmails(process.env.LEAD_NOTIFICATION_EMAIL),
  ]),
);

export function getAdminEmails(): string[] {
  return ADMIN_EMAILS;
}

function roleFromClaims(claims: Record<string, unknown>, email?: string): AdminRole | null {
  if (claims.role === "owner" || claims.admin === true) return "owner";
  if (claims.role === "estimator") return "estimator";
  if (email && getAdminEmails().includes(email.toLowerCase())) return "owner";
  return null;
}

export async function signInWithPassword(email: string, password: string): Promise<string> {
  const res = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${getFirebaseWebApiKey()}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, returnSecureToken: true }),
    },
  );

  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.idToken) {
    throw new Error(json.error?.message || "firebase_login_failed");
  }

  return json.idToken as string;
}

export async function createAdminSession(idToken: string): Promise<void> {
  const expiresIn = FIREBASE_SESSION_DAYS * 24 * 60 * 60 * 1000;
  const decoded = await firebaseAuth().verifyIdToken(idToken);
  const role = roleFromClaims(decoded, decoded.email);

  if (!decoded.email || !role) {
    throw new Error("unauthorized_admin");
  }

  const sessionCookie = await firebaseAuth().createSessionCookie(idToken, { expiresIn });
  cookies().set(FIREBASE_SESSION_COOKIE, sessionCookie, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: expiresIn / 1000,
  });
}

export async function clearAdminSession(): Promise<void> {
  cookies().delete(FIREBASE_SESSION_COOKIE);
}

export async function getAdminUser(): Promise<AdminSessionUser | null> {
  const sessionCookie = cookies().get(FIREBASE_SESSION_COOKIE)?.value;
  if (!sessionCookie) return null;

  try {
    const decoded = await firebaseAuth().verifySessionCookie(sessionCookie, true);
    const role = roleFromClaims(decoded, decoded.email);
    if (!decoded.email || !role) return null;
    return { uid: decoded.uid, email: decoded.email, role };
  } catch {
    return null;
  }
}

export async function requireAdminUser(nextPath = "/admin"): Promise<AdminSessionUser> {
  const user = await getAdminUser();
  if (!user) redirect(`/admin/login?next=${encodeURIComponent(nextPath)}`);
  return user;
}
