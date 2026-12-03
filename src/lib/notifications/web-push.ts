import crypto from "node:crypto";
import { prisma } from "@/lib/prisma";
import { decryptCredential, encryptCredential } from "@/lib/mfa/crypto";

export interface WebPushSubscriptionInput {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}

export interface WebPushPayload {
  title: string;
  body: string;
  url?: string;
  icon?: string;
  tag?: string;
}

export interface WebPushResult {
  success: boolean;
  status?: number;
  gone?: boolean;
  error?: string;
}

const VAPID_SETTING_KEY = "web_push_vapid_v1";

interface StoredVapidKeys {
  publicKey: string;
  privatePemEncrypted: string;
}

let cachedKeys: { publicKey: string; privatePem: string } | null = null;

function pad32(buf: Buffer): Buffer {
  if (buf.length === 32) return buf;
  if (buf.length > 32) return buf.subarray(buf.length - 32);
  return Buffer.concat([Buffer.alloc(32 - buf.length), buf]);
}

function publicPemToUncompressedBase64Url(publicKey: crypto.KeyObject): string {
  const jwk = publicKey.export({ format: "jwk" }) as { x?: string; y?: string };
  if (!jwk.x || !jwk.y) throw new Error("Invalid EC public key JWK");
  const xBuf = pad32(Buffer.from(jwk.x, "base64url"));
  const yBuf = pad32(Buffer.from(jwk.y, "base64url"));
  const raw = Buffer.concat([Buffer.from([0x04]), xBuf, yBuf]);
  return raw.toString("base64url");
}

function rawKeysFromEnv(): { publicKey: string; privatePem: string } | null {
  const pub = process.env.VAPID_PUBLIC_KEY?.trim();
  const priv = process.env.VAPID_PRIVATE_KEY?.trim();
  if (!pub || !priv) return null;
  if (priv.includes("BEGIN")) {
    return { publicKey: pub, privatePem: priv.replace(/\\n/g, "\n") };
  }
  const pubBuf = Buffer.from(pub, "base64url");
  const dBuf = Buffer.from(priv, "base64url");
  if (pubBuf.length !== 65 || dBuf.length !== 32) return null;
  const keyObj = crypto.createPrivateKey({
    key: {
      kty: "EC",
      crv: "P-256",
      x: pubBuf.subarray(1, 33).toString("base64url"),
      y: pubBuf.subarray(33, 65).toString("base64url"),
      d: dBuf.toString("base64url"),
    },
    format: "jwk",
  });
  return {
    publicKey: pub,
    privatePem: keyObj.export({ type: "pkcs8", format: "pem" }).toString(),
  };
}

export async function getOrCreateVapidKeys(): Promise<{ publicKey: string; privatePem: string }> {
  const envKeys = rawKeysFromEnv();
  if (envKeys) return envKeys;
  if (cachedKeys) return cachedKeys;

  const existing = await prisma.siteSetting.findUnique({ where: { key: VAPID_SETTING_KEY } });
  if (existing?.value) {
    try {
      const parsed = JSON.parse(existing.value) as StoredVapidKeys;
      if (parsed.publicKey && parsed.privatePemEncrypted) {
        const privatePem = decryptCredential(parsed.privatePemEncrypted);
        cachedKeys = { publicKey: parsed.publicKey, privatePem };
        return cachedKeys;
      }
    } catch {
      // Regenerate below if corrupted
    }
  }

  const { publicKey, privateKey } = crypto.generateKeyPairSync("ec", { namedCurve: "prime256v1" });
  const publicBase64Url = publicPemToUncompressedBase64Url(publicKey);
  const privatePem = privateKey.export({ type: "pkcs8", format: "pem" }).toString();
  const payload: StoredVapidKeys = {
    publicKey: publicBase64Url,
    privatePemEncrypted: encryptCredential(privatePem),
  };

  await prisma.siteSetting.upsert({
    where: { key: VAPID_SETTING_KEY },
    create: { key: VAPID_SETTING_KEY, value: JSON.stringify(payload) },
    update: { value: JSON.stringify(payload) },
  });

  cachedKeys = { publicKey: publicBase64Url, privatePem };
  return cachedKeys;
}

export function encryptWebPushPayload(
  sub: WebPushSubscriptionInput,
  plaintext: Buffer
): Buffer {
  const uaPublic = Buffer.from(sub.keys.p256dh, "base64url");
  const authSecret = Buffer.from(sub.keys.auth, "base64url");
  if (uaPublic.length !== 65 || authSecret.length < 16) {
    throw new Error("Invalid Web Push subscription key material");
  }

  const ecdh = crypto.createECDH("prime256v1");
  const asPublic = ecdh.generateKeys();
  const sharedSecret = ecdh.computeSecret(uaPublic);

  const keyInfo = Buffer.concat([Buffer.from("WebPush: info\x00"), uaPublic, asPublic]);
  const ikm = Buffer.from(crypto.hkdfSync("sha256", sharedSecret, authSecret, keyInfo, 32));

  const salt = crypto.randomBytes(16);
  const cek = Buffer.from(crypto.hkdfSync("sha256", ikm, salt, Buffer.from("Content-Encoding: aes128gcm\x00"), 16));
  const nonce = Buffer.from(crypto.hkdfSync("sha256", ikm, salt, Buffer.from("Content-Encoding: nonce\x00"), 12));

  const record = Buffer.concat([plaintext, Buffer.from([0x02])]);
  const cipher = crypto.createCipheriv("aes-128-gcm", cek, nonce);
  const encrypted = Buffer.concat([cipher.update(record), cipher.final()]);
  const authTag = cipher.getAuthTag();

  const header = Buffer.alloc(21 + asPublic.length);
  salt.copy(header, 0);
  header.writeUInt32BE(4096, 16);
  header.writeUInt8(asPublic.length, 20);
  asPublic.copy(header, 21);

  return Buffer.concat([header, encrypted, authTag]);
}

function signVapidJwt(endpointUrl: string, privatePem: string): string {
  const origin = new URL(endpointUrl).origin;
  const exp = Math.floor(Date.now() / 1000) + 12 * 3600;
  const header = Buffer.from(JSON.stringify({ typ: "JWT", alg: "ES256" })).toString("base64url");
  const claims = Buffer.from(
    JSON.stringify({ aud: origin, exp, sub: "mailto:support@aihaat.shop" })
  ).toString("base64url");
  const unsigned = `${header}.${claims}`;
  const sig = crypto.sign("sha256", Buffer.from(unsigned), {
    key: privatePem,
    dsaEncoding: "ieee-p1363",
  });
  return `${unsigned}.${sig.toString("base64url")}`;
}

export async function sendWebPushNotification(
  sub: WebPushSubscriptionInput,
  payload: WebPushPayload
): Promise<WebPushResult> {
  try {
    const endpointUrl = new URL(sub.endpoint);
    if (endpointUrl.protocol !== "https:") {
      return { success: false, error: "Push endpoint must be HTTPS" };
    }
    const { publicKey, privatePem } = await getOrCreateVapidKeys();
    const jwt = signVapidJwt(sub.endpoint, privatePem);
    const body = encryptWebPushPayload(sub, Buffer.from(JSON.stringify(payload), "utf8"));

    const res = await fetch(sub.endpoint, {
      method: "POST",
      headers: {
        TTL: "86400",
        "Content-Encoding": "aes128gcm",
        "Content-Type": "application/octet-stream",
        Authorization: `vapid t=${jwt}, k=${publicKey}`,
      },
      body: new Uint8Array(body),
      signal: AbortSignal.timeout(8000),
    });

    if (res.status === 200 || res.status === 201 || res.status === 202) {
      return { success: true, status: res.status };
    }
    return {
      success: false,
      status: res.status,
      gone: res.status === 404 || res.status === 410,
      error: `Push service HTTP ${res.status}`,
    };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Push request failed",
    };
  }
}
