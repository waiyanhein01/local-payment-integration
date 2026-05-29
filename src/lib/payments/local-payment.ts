import { z } from "zod";

import {
  create2C2PKBZPayPayment,
  inquiry2C2PPayment,
  verify2C2PCallback,
} from "@/lib/payments/two-c-two-p-kbzpay";
import type {
  CreateLocalPaymentInput,
  InquiryLocalPaymentInput,
} from "@/lib/payments/types";

const localPaymentEnvSchema = z.object({
  LOCAL_PAYMENT_PROVIDER: z.literal("2C2P_KBZPAY").default("2C2P_KBZPAY"),
});

export async function createLocalPayment(input: CreateLocalPaymentInput) {
  switch (getLocalPaymentProvider()) {
    case "2C2P_KBZPAY":
      return create2C2PKBZPayPayment(input);
  }
}

export async function verifyLocalPaymentCallback(body: unknown) {
  switch (getLocalPaymentProvider()) {
    case "2C2P_KBZPAY":
      return verify2C2PCallback(body);
  }
}

export async function inquiryLocalPayment(input: InquiryLocalPaymentInput) {
  switch (getLocalPaymentProvider()) {
    case "2C2P_KBZPAY":
      return inquiry2C2PPayment(input);
  }
}

export function getLocalPaymentProvider() {
  return localPaymentEnvSchema.parse(process.env).LOCAL_PAYMENT_PROVIDER;
}
