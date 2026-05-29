import { z } from "zod";

export const ORDER_STATUSES = ["PENDING", "PAID", "FAILED", "CANCELLED"] as const;
export const LOCAL_PAYMENT_PROVIDERS = ["2C2P_KBZPAY"] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];
export type LocalPaymentProvider = (typeof LOCAL_PAYMENT_PROVIDERS)[number];

export type CreateLocalPaymentInput = {
  productName: string;
  amount: number;
  currency: string;
  invoiceNo: string;
};

export type CreateLocalPaymentResult = {
  paymentToken?: string;
  redirectUrl?: string;
  deeplink?: string;
  transactionId?: string;
  referenceNo?: string;
  responseCode?: string;
  responseDesc?: string;
  rawProviderResponse: unknown;
};

export type VerifiedPaymentMessage = {
  invoiceNo: string;
  status: OrderStatus;
  transactionId?: string;
  referenceNo?: string;
  responseCode?: string;
  responseDesc?: string;
  amount?: number;
  currency?: string;
  rawProviderResponse: unknown;
};

export type InquiryLocalPaymentInput = {
  invoiceNo: string;
};

export const inquiryRequestSchema = z
  .object({
    orderId: z.string().min(1).optional(),
    invoiceNo: z.string().min(1).optional(),
  })
  .refine((value) => value.orderId || value.invoiceNo, {
    message: "orderId or invoiceNo is required",
  });

export type InquiryRequest = z.infer<typeof inquiryRequestSchema>;
