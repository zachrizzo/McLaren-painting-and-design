import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import {
  ALLOWED_QUOTE_PHOTO_TYPES,
  extensionForContentType,
  MAX_QUOTE_PHOTO_BYTES,
  QUOTE_PHOTO_PROVIDER,
} from "@/lib/quote-photos";
import { firebaseBucket, signedReadUrl } from "@/lib/firebase/admin";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const formData = await req.formData().catch(() => null);
  const file = formData?.get("file");

  if (!(file instanceof File)) {
    return NextResponse.json({ ok: false, error: "missing_file" }, { status: 400 });
  }

  if (!ALLOWED_QUOTE_PHOTO_TYPES.includes(file.type)) {
    return NextResponse.json({ ok: false, error: "unsupported_file_type" }, { status: 400 });
  }

  if (file.size > MAX_QUOTE_PHOTO_BYTES) {
    return NextResponse.json({ ok: false, error: "file_too_large" }, { status: 400 });
  }

  const ext = extensionForContentType(file.type);
  const month = new Date().toISOString().slice(0, 7);
  const path = `incoming/${month}/${crypto.randomUUID()}.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  const bucket = firebaseBucket();
  const storageFile = bucket.file(path);

  try {
    await storageFile.save(buffer, {
      resumable: false,
      contentType: file.type,
      metadata: {
        metadata: {
          originalName: file.name,
          uploadedFrom: "quote-tool",
        },
      },
    });
  } catch (error) {
    console.error("quote photo upload failed", error);
    return NextResponse.json({ ok: false, error: "upload_failed" }, { status: 500 });
  }

  let previewUrl: string | null = null;
  try {
    previewUrl = await signedReadUrl(bucket, path, 2 * 60 * 60 * 1000);
  } catch (signedError) {
    console.error("quote photo signed url failed", signedError);
  }

  return NextResponse.json({
    ok: true,
    photo: {
      provider: QUOTE_PHOTO_PROVIDER,
      bucket: bucket.name,
      path,
      name: file.name,
      type: file.type,
      size: file.size,
    },
    previewUrl,
  });
}
