import crypto from "node:crypto";
import { jwtVerify, SignJWT } from "jose";

export function stableStringify(value: unknown): string {
  if (value === undefined) {
    return JSON.stringify(null);
  }

  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }

  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item)).join(",")}]`;
  }

  const entries = Object.entries(value)
    .filter(([, entryValue]) => entryValue !== undefined)
    .sort(([leftKey], [rightKey]) => leftKey.localeCompare(rightKey));

  return `{${entries
    .map(
      ([key, entryValue]) =>
        `${JSON.stringify(key)}:${stableStringify(entryValue)}`,
    )
    .join(",")}}`;
}

export function createSignature(payload: unknown, secretKey: string): string {
  return crypto
    .createHmac("sha256", secretKey)
    .update(stableStringify(payload))
    .digest("hex");
}

export function verifySignature(
  payload: unknown,
  signature: string,
  secretKey: string,
) {
  const expectedSignature = createSignature(payload, secretKey);
  const signatureBuffer = Buffer.from(signature);
  const expectedSignatureBuffer = Buffer.from(expectedSignature);

  if (signatureBuffer.length !== expectedSignatureBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(signatureBuffer, expectedSignatureBuffer);
}

export async function signHs256Jwt(
  payload: Record<string, unknown>,
  secretKey: string,
) {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setIssuedAt()
    .sign(new TextEncoder().encode(secretKey));
}

export async function verifyHs256Jwt(token: string, secretKey: string) {
  const { payload } = await jwtVerify(token, new TextEncoder().encode(secretKey), {
    algorithms: ["HS256"],
  });

  return payload as Record<string, unknown>;
}
