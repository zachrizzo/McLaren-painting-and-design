export const QUOTE_PHOTO_PROVIDER = "firebase-storage";
export const MAX_QUOTE_PHOTO_BYTES = 8 * 1024 * 1024;

export const ALLOWED_QUOTE_PHOTO_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
];

export type QuotePhotoReference = {
  provider?: typeof QUOTE_PHOTO_PROVIDER;
  bucket: string;
  path: string;
  name?: string;
  type?: string;
  size?: number;
};

export function extensionForContentType(contentType: string): string {
  switch (contentType) {
    case "image/png":
      return "png";
    case "image/webp":
      return "webp";
    case "image/heic":
      return "heic";
    case "image/heif":
      return "heif";
    case "image/jpeg":
    default:
      return "jpg";
  }
}

export function isQuotePhotoReference(value: unknown): value is QuotePhotoReference {
  if (!value || typeof value !== "object") return false;
  const photo = value as Partial<QuotePhotoReference>;
  return typeof photo.bucket === "string" && typeof photo.path === "string";
}
