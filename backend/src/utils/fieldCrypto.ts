import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

/**
 * Field-level encryption for sensitive values stored in the database (astrologer bank
 * account numbers and PAN). AES-256-GCM, key from PAYOUT_ENCRYPTION_KEY (32 bytes, base64).
 * Stored format: `v1:<iv b64>:<tag b64>:<ciphertext b64>` — the version prefix leaves room
 * for key rotation. The key is read on every call (never cached) so a late-loaded .env and
 * tests both work. Never log plain values or put them in audit records.
 */
const VERSION = "v1";

function loadKey(): Buffer | null {
  const raw = process.env.PAYOUT_ENCRYPTION_KEY;
  if (!raw) return null;
  const key = Buffer.from(raw, "base64");
  return key.length === 32 ? key : null;
}

function requireKey(): Buffer {
  const key = loadKey();
  if (!key) throw new Error("PAYOUT_ENCRYPTION_KEY missing or invalid");
  return key;
}

export function isFieldCryptoConfigured(): boolean {
  return loadKey() !== null;
}

export function encryptField(plain: string): string {
  const key = requireKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [VERSION, iv.toString("base64"), tag.toString("base64"), ciphertext.toString("base64")].join(":");
}

export function decryptField(stored: string): string {
  const key = requireKey();
  const [version, ivB64, tagB64, ctB64] = stored.split(":");
  if (version !== VERSION || !ivB64 || !tagB64 || ctB64 === undefined) throw new Error("Unrecognised encrypted value");
  const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(ivB64, "base64"));
  decipher.setAuthTag(Buffer.from(tagB64, "base64"));
  return Buffer.concat([decipher.update(Buffer.from(ctB64, "base64")), decipher.final()]).toString("utf8");
}
