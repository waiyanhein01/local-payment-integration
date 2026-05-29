import crypto from "node:crypto";

import { z } from "zod";

import {
  createSignature,
  signHs256Jwt,
  verifyHs256Jwt,
} from "@/lib/payments/signature";
import type {
  CreateLocalPaymentInput,
  CreateLocalPaymentResult,
  InquiryLocalPaymentInput,
  VerifiedPaymentMessage,
} from "@/lib/payments/types";

const envSchema = z.object({
  NEXT_PUBLIC_APP_URL: z.string().url(),
  TWO_C_TWO_P_MERCHANT_ID: z.string().min(1),
  TWO_C_TWO_P_SECRET_KEY: z.string().min(1),
  TWO_C_TWO_P_API_URL: z.string().url(),
  TWO_C_TWO_P_PAYMENT_CHANNEL: z.string().default("DPAY"),
});

const jwtCallbackSchema = z.object({
  payload: z.string().min(1).optional(),
  paymentResponse: z.string().min(1).optional(),
  response: z.string().min(1).optional(),
});

const signedCallbackSchema = z
  .object({
    signature: z.string().min(1).optional(),
    sign: z.string().min(1).optional(),
    hash: z.string().min(1).optional(),
  })
  .passthrough();

const providerPayloadSchema = z
  .object({
    invoiceNo: z.string().min(1),
    respCode: z.string().optional(),
    responseCode: z.string().optional(),
    respDesc: z.string().optional(),
    responseDesc: z.string().optional(),
    status: z.string().optional(),
    transactionId: z.string().optional(),
    tranRef: z.string().optional(),
    referenceNo: z.string().optional(),
    amount: z.union([z.string(), z.number()]).optional(),
    currencyCode: z.string().optional(),
    currency: z.string().optional(),
  })
  .passthrough();

type TwoCTwoPEnv = z.infer<typeof envSchema>;

export async function create2C2PKBZPayPayment(
  input: CreateLocalPaymentInput,
): Promise<CreateLocalPaymentResult> {
  const config = getConfig();
  const callbackUrl = `${config.NEXT_PUBLIC_APP_URL}/api/payments/local/callback`;

  if (process.env.NODE_ENV === "production" && !callbackUrl.startsWith("https://")) {
    throw new Error("2C2P backend callback URL must use HTTPS in production");
  }

  const payload = {
    merchantID: config.TWO_C_TWO_P_MERCHANT_ID,
    invoiceNo: input.invoiceNo,
    description: input.productName,
    amount: input.amount,
    currencyCode: input.currency,
    nonceStr: crypto.randomUUID(),
    paymentChannel: [config.TWO_C_TWO_P_PAYMENT_CHANNEL],
    backendReturnUrl: callbackUrl,
    frontendReturnUrl: `${config.NEXT_PUBLIC_APP_URL}/payment/success`,
    frontendFailUrl: `${config.NEXT_PUBLIC_APP_URL}/payment/failed`,
  };

  // TODO(2C2P merchant docs): Replace this generic HS256 request token wrapper
  // and endpoint path with the exact 2C2P Payment Token API contract for KBZPay.
  const requestToken = await signHs256Jwt(payload, config.TWO_C_TWO_P_SECRET_KEY);
  const rawProviderResponse = await postProviderJson(config.TWO_C_TWO_P_API_URL, {
    payload: requestToken,
  });

  return {
    paymentToken: readString(rawProviderResponse, [
      "paymentToken",
      "paymentTokenId",
      "token",
    ]),
    redirectUrl: readString(rawProviderResponse, [
      "redirectUrl",
      "webPaymentUrl",
      "paymentUrl",
      "url",
    ]),
    deeplink: readString(rawProviderResponse, ["deeplink", "deepLink", "appLink"]),
    transactionId: readString(rawProviderResponse, [
      "transactionId",
      "paymentId",
      "tranRef",
    ]),
    referenceNo: readString(rawProviderResponse, ["referenceNo", "reference", "tranRef"]),
    responseCode: readString(rawProviderResponse, ["respCode", "responseCode"]),
    responseDesc: readString(rawProviderResponse, ["respDesc", "responseDesc"]),
    rawProviderResponse,
  };
}

export async function verify2C2PCallback(
  body: unknown,
): Promise<VerifiedPaymentMessage> {
  const config = getConfig();
  const jwtBody = jwtCallbackSchema.safeParse(body);

  if (jwtBody.success) {
    const token =
      jwtBody.data.payload ?? jwtBody.data.paymentResponse ?? jwtBody.data.response;

    if (token) {
      // TODO(2C2P merchant docs): Confirm the callback JWT field name,
      // encryption layer if any, expected claims, and replay protection rules.
      const verifiedPayload = await verifyHs256Jwt(
        token,
        config.TWO_C_TWO_P_SECRET_KEY,
      );

      return normalizeVerifiedPayload(verifiedPayload);
    }
  }

  const signedBody = signedCallbackSchema.parse(body);
  const signature = signedBody.signature ?? signedBody.sign ?? signedBody.hash;

  if (!signature) {
    throw new Error("Missing callback signature");
  }

  const unsignedBody = { ...signedBody };
  delete unsignedBody.signature;
  delete unsignedBody.sign;
  delete unsignedBody.hash;

  // TODO(2C2P merchant docs): Replace this fallback with the official callback
  // signature algorithm if the merchant account does not use JWT callbacks.
  if (!createAndCompareFallbackSignature(unsignedBody, signature, config)) {
    throw new Error("Invalid callback signature");
  }

  return normalizeVerifiedPayload(unsignedBody);
}

export async function inquiry2C2PPayment(
  input: InquiryLocalPaymentInput,
): Promise<VerifiedPaymentMessage> {
  const config = getConfig();
  const payload = {
    merchantID: config.TWO_C_TWO_P_MERCHANT_ID,
    invoiceNo: input.invoiceNo,
    nonceStr: crypto.randomUUID(),
  };

  // TODO(2C2P merchant docs): Replace `/inquiry` and response parsing with the
  // official 2C2P transaction inquiry endpoint and exact signed/JWT envelope.
  const requestToken = await signHs256Jwt(payload, config.TWO_C_TWO_P_SECRET_KEY);
  const rawProviderResponse = await postProviderJson(
    `${config.TWO_C_TWO_P_API_URL.replace(/\/$/, "")}/inquiry`,
    { payload: requestToken },
  );

  const envelope = jwtCallbackSchema.safeParse(rawProviderResponse);
  const token =
    envelope.success &&
    (envelope.data.payload ?? envelope.data.paymentResponse ?? envelope.data.response);

  if (token) {
    const verifiedPayload = await verifyHs256Jwt(
      token,
      config.TWO_C_TWO_P_SECRET_KEY,
    );

    return normalizeVerifiedPayload(verifiedPayload);
  }

  return normalizeVerifiedPayload(rawProviderResponse);
}

function getConfig(): TwoCTwoPEnv {
  const parsed = envSchema.safeParse(process.env);

  if (!parsed.success) {
    throw new Error("2C2P KBZPay environment variables are not configured");
  }

  return parsed.data;
}

async function postProviderJson(url: string, payload: Record<string, unknown>) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    cache: "no-store",
  });
  const rawText = await response.text();
  const data = rawText ? JSON.parse(rawText) : {};

  if (!response.ok) {
    throw new Error(`Payment provider request failed with status ${response.status}`);
  }

  return data;
}

function normalizeVerifiedPayload(payload: unknown): VerifiedPaymentMessage {
  const parsed = providerPayloadSchema.parse(payload);
  const responseCode = parsed.respCode ?? parsed.responseCode;

  return {
    invoiceNo: parsed.invoiceNo,
    status: normalize2C2PStatus(parsed.status ?? responseCode),
    transactionId: parsed.transactionId ?? parsed.tranRef,
    referenceNo: parsed.referenceNo ?? parsed.tranRef,
    responseCode,
    responseDesc: parsed.respDesc ?? parsed.responseDesc,
    amount: normalizeAmount(parsed.amount),
    currency: parsed.currencyCode ?? parsed.currency,
    rawProviderResponse: payload,
  };
}

function normalize2C2PStatus(statusOrCode?: string): VerifiedPaymentMessage["status"] {
  const normalized = statusOrCode?.toUpperCase();

  if (["0000", "00", "SUCCESS", "SUCCEEDED", "APPROVED", "PAID"].includes(normalized ?? "")) {
    return "PAID";
  }

  if (["CANCELLED", "CANCELED", "EXPIRED", "VOID"].includes(normalized ?? "")) {
    return "CANCELLED";
  }

  if (["FAILED", "FAIL", "DECLINED", "ERROR", "REJECTED"].includes(normalized ?? "")) {
    return "FAILED";
  }

  return "PENDING";
}

function normalizeAmount(value: unknown) {
  if (typeof value === "number") {
    return value;
  }

  if (typeof value === "string" && value.trim().length > 0) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : undefined;
  }

  return undefined;
}

function readString(value: unknown, keys: string[]) {
  if (!value || typeof value !== "object") {
    return undefined;
  }

  const record = value as Record<string, unknown>;

  for (const key of keys) {
    const result = record[key];

    if (typeof result === "string" && result.length > 0) {
      return result;
    }
  }

  return undefined;
}

function createAndCompareFallbackSignature(
  payload: Record<string, unknown>,
  signature: string,
  config: TwoCTwoPEnv,
) {
  const expectedSignature = createSignature(payload, config.TWO_C_TWO_P_SECRET_KEY);
  const signatureBuffer = Buffer.from(signature);
  const expectedSignatureBuffer = Buffer.from(expectedSignature);

  if (signatureBuffer.length !== expectedSignatureBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(signatureBuffer, expectedSignatureBuffer);
}
