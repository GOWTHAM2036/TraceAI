import crypto from "crypto";
import { getServerEnv } from "@/lib/env";

/**
 * Masks an email address or phone number so it is never exposed in public API responses.
 */
export function maskContact(contact?: string | null): string | undefined {
  const trimmed = contact?.trim();
  if (!trimmed) return undefined;

  if (trimmed.includes("@")) {
    const [local, domain] = trimmed.split("@");
    const visible = local.slice(0, Math.min(2, local.length));
    return `${visible}***@${domain}`;
  }

  const digits = trimmed.replace(/\D/g, "");
  if (digits.length >= 4) {
    return `***-***-${digits.slice(-4)}`;
  }

  return `${trimmed.slice(0, 2)}***`;
}

function getEncryptionKey(): Buffer {
  const env = getServerEnv();
  const base =
    env.supabaseServiceRoleKey ||
    env.geminiApiKey ||
    env.supabaseAnonKey ||
    "traceai-dev-ephemeral-secret";
  return crypto.createHash("sha256").update(`traceai-aes:${base}`).digest();
}

/**
 * Encrypts and authenticates a payload using AES-256-GCM so sensitive
 * server criteria (like verification expected answers) cannot be decoded by clients.
 */
export function signPayloadToken<T extends object>(payload: T): string {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const plaintext = Buffer.from(JSON.stringify(payload), "utf8");
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString("base64url")}.${encrypted.toString("base64url")}.${authTag.toString("base64url")}`;
}

export function verifyPayloadToken<T extends object>(token: string): T | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [ivB64, encB64, tagB64] = parts;

  try {
    const key = getEncryptionKey();
    const iv = Buffer.from(ivB64, "base64url");
    const encrypted = Buffer.from(encB64, "base64url");
    const authTag = Buffer.from(tagB64, "base64url");
    const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([
      decipher.update(encrypted),
      decipher.final(),
    ]);
    return JSON.parse(decrypted.toString("utf8")) as T;
  } catch {
    return null;
  }
}
