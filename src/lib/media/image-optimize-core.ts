// Pure upload policy for images. No sharp or fs imports, so tests run under node --test.
// The storage pipeline lives in optimizer.ts; this module decides what is accepted and at what size.

export const ALLOWED_RASTER_MIME = ["image/jpeg", "image/png", "image/webp"] as const;
export const PASSTHROUGH_MIME = ["image/svg+xml", "image/gif"] as const;
export const MAX_BYTES = 10 * 1024 * 1024;

export type UploadKind = "product" | "banner" | "avatar" | "generic";

/** Longest edge to keep, by use. Only downscaling is ever applied. */
export const MAX_EDGE: Record<UploadKind, number> = {
  banner: 1200,
  product: 800,
  avatar: 512,
  generic: 1200,
};

export type UploadDecision =
  | { action: "reject"; reason: string }
  | { action: "passthrough"; reason: string }
  | { action: "optimize"; targetEdge: number; outputExt: "webp" };

export function decideUpload(input: { mime: string; bytes: number; kind: UploadKind }): UploadDecision {
  const mime = input.mime.toLowerCase();
  if (!Number.isFinite(input.bytes) || input.bytes <= 0) return { action: "reject", reason: "empty file" };
  if (input.bytes > MAX_BYTES) return { action: "reject", reason: "file exceeds 10 MB" };
  if ((PASSTHROUGH_MIME as readonly string[]).includes(mime)) {
    return { action: "passthrough", reason: "vector and animated formats are stored unchanged" };
  }
  if (!(ALLOWED_RASTER_MIME as readonly string[]).includes(mime)) {
    return { action: "reject", reason: "unsupported image type" };
  }
  return { action: "optimize", targetEdge: MAX_EDGE[input.kind], outputExt: "webp" };
}

/** Downscale-only target size. Never enlarges. Keeps aspect ratio. */
export function targetSize(width: number, height: number, maxEdge: number): { width: number; height: number } {
  if (width <= 0 || height <= 0) return { width, height };
  const longest = Math.max(width, height);
  if (longest <= maxEdge) return { width, height };
  const scale = maxEdge / longest;
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/** Safe output name: lowercase, ASCII, no path parts, one extension. */
export function safeOutputName(originalName: string, ext: string, prefix = "img"): string {
  const base = (originalName || prefix)
    .split(/[\\/]/).pop()!
    .replace(/\.[^.]*$/, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || prefix;
  return `${base}.${ext.replace(/^\./, "").toLowerCase()}`;
}
