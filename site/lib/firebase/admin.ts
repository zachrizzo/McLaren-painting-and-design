import { cert, getApps, initializeApp, applicationDefault, type App } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getStorage } from "firebase-admin/storage";
import type { Bucket } from "@google-cloud/storage";
import {
  getFirebaseClientEmail,
  getFirebasePrivateKey,
  getFirebaseProjectId,
  getFirebaseStorageBucket,
} from "@/lib/firebase/env";

let app: App | null = null;

export function firebaseAdminApp(): App {
  if (app) return app;
  const existing = getApps()[0];
  if (existing) {
    app = existing;
    return app;
  }

  const projectId = getFirebaseProjectId();
  const clientEmail = getFirebaseClientEmail();
  const privateKey = getFirebasePrivateKey();

  app = initializeApp({
    projectId,
    storageBucket: getFirebaseStorageBucket(),
    credential:
      clientEmail && privateKey
        ? cert({ projectId, clientEmail, privateKey })
        : applicationDefault(),
  });
  return app;
}

export function firebaseAuth() {
  return getAuth(firebaseAdminApp());
}

export function firebaseBucket() {
  return getStorage(firebaseAdminApp()).bucket(getFirebaseStorageBucket());
}

export async function signedReadUrl(
  bucket: Bucket,
  path: string,
  ttlMs: number,
): Promise<string> {
  const [url] = await bucket.file(path).getSignedUrl({
    action: "read",
    expires: Date.now() + ttlMs,
  });
  return url;
}
