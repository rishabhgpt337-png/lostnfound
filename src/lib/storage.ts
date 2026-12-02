import fs from "node:fs/promises";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { ALLOWED_IMAGE_TYPES, MAX_IMAGE_BYTES } from "./constants";

const UPLOAD_DIR = path.resolve(process.cwd(), process.env.UPLOAD_DIR || "./data/uploads");
const NAME_RE = /^[a-f0-9]{32}\.(jpg|png|webp|gif)$/;

export interface StoredImage {
  name: string;
  contentType: string;
}

function extFromMagic(buffer: Uint8Array): { ext: string; type: string } | null {
  if (buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: "jpg", type: "image/jpeg" };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47 &&
    buffer[4] === 0x0d && buffer[5] === 0x0a && buffer[6] === 0x1a && buffer[7] === 0x0a
  ) {
    return { ext: "png", type: "image/png" };
  }
  // GIF87a / GIF89a
  if (
    buffer[0] === 0x47 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x38
  ) {
    return { ext: "gif", type: "image/gif" };
  }
  // WEBP: RIFF....WEBP
  if (
    buffer[0] === 0x52 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x46 &&
    buffer[8] === 0x57 && buffer[9] === 0x45 && buffer[10] === 0x42 && buffer[11] === 0x50
  ) {
    return { ext: "webp", type: "image/webp" };
  }
  return null;
}

export interface ImageValidation {
  ok: boolean;
  error?: string;
  buffer?: Buffer;
  ext?: string;
  contentType?: string;
}

export async function validateImageFile(file: File | null): Promise<ImageValidation> {
  if (!file || file.size === 0) return { ok: true };

  if (file.size > MAX_IMAGE_BYTES) {
    return { ok: false, error: "That photo is larger than 5 MB. Please choose a smaller one." };
  }
  if (file.type && !ALLOWED_IMAGE_TYPES.includes(file.type)) {
    return { ok: false, error: "Use a JPG, PNG, WebP or GIF image." };
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const detected = extFromMagic(buffer);
  if (!detected) {
    return { ok: false, error: "That file is not a readable image. Try exporting it as JPG or PNG." };
  }
  return { ok: true, buffer, ext: detected.ext, contentType: detected.type };
}

export async function saveImage(buffer: Buffer, ext: string): Promise<string> {
  await fs.mkdir(UPLOAD_DIR, { recursive: true });
  const name = `${randomBytes(16).toString("hex")}.${ext}`;
  await fs.writeFile(path.join(UPLOAD_DIR, name), buffer, { flag: "wx" });
  return name;
}

export async function deleteImage(name: string): Promise<void> {
  if (!NAME_RE.test(name)) return;
  await fs.rm(path.join(UPLOAD_DIR, name), { force: true });
}

export function isValidImageName(name: string): boolean {
  return NAME_RE.test(name);
}

export async function readImage(name: string): Promise<Buffer | null> {
  if (!NAME_RE.test(name)) return null;
  try {
    return await fs.readFile(path.join(UPLOAD_DIR, name));
  } catch {
    return null;
  }
}

export function imageContentType(name: string): string {
  if (name.endsWith(".png")) return "image/png";
  if (name.endsWith(".webp")) return "image/webp";
  if (name.endsWith(".gif")) return "image/gif";
  return "image/jpeg";
}

export function imageUrl(name: string): string {
  return name ? `/api/uploads/${name}` : "";
}
