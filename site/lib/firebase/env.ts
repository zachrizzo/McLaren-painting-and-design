export const FIREBASE_SESSION_COOKIE = "__session";
export const FIREBASE_SESSION_DAYS = 7;

export function getFirebaseProjectId(): string {
  const projectId =
    process.env.FIREBASE_PROJECT_ID ||
    process.env.GOOGLE_CLOUD_PROJECT ||
    process.env.GCLOUD_PROJECT;
  if (!projectId) throw new Error("Firebase env missing: FIREBASE_PROJECT_ID required.");
  return projectId;
}

export function getFirebaseWebApiKey(): string {
  const key = process.env.NEXT_PUBLIC_FIREBASE_API_KEY || process.env.FIREBASE_WEB_API_KEY;
  if (!key) {
    throw new Error("Firebase env missing: NEXT_PUBLIC_FIREBASE_API_KEY required.");
  }
  return key;
}

export function getFirebaseStorageBucket(): string {
  const bucket =
    process.env.FIREBASE_STORAGE_BUCKET ||
    process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ||
    `${getFirebaseProjectId()}.firebasestorage.app`;
  return bucket;
}

export function getFirebaseClientEmail(): string | undefined {
  return process.env.FIREBASE_CLIENT_EMAIL;
}

export function getFirebasePrivateKey(): string | undefined {
  return process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");
}

export function getFirebaseDatabaseUrl(): string {
  const url = process.env.FIREBASE_DATABASE_URL || process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "Firebase SQL env missing: FIREBASE_DATABASE_URL or DATABASE_URL required.",
    );
  }
  return url;
}
