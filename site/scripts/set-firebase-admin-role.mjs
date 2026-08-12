import { applicationDefault, cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

const [, , email, role] = process.argv;

if (!email || !["owner", "estimator"].includes(role)) {
  console.error("Usage: node scripts/set-firebase-admin-role.mjs rob@example.com owner|estimator");
  process.exit(1);
}

const projectId =
  process.env.FIREBASE_PROJECT_ID || process.env.GOOGLE_CLOUD_PROJECT || process.env.GCLOUD_PROJECT;
const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");

if (!projectId) {
  console.error("FIREBASE_PROJECT_ID is required.");
  process.exit(1);
}

if (!getApps().length) {
  initializeApp({
    projectId,
    credential:
      clientEmail && privateKey
        ? cert({ projectId, clientEmail, privateKey })
        : applicationDefault(),
  });
}

const auth = getAuth();
const user = await auth.getUserByEmail(email);
await auth.setCustomUserClaims(user.uid, { role, admin: role === "owner" });

console.log(`Set ${email} to ${role}. They should sign out and back in.`);
