import crypto from "node:crypto";

import { NextResponse } from "next/server";

import { Prisma } from "@/generated/prisma/client";
import { premiumPlan } from "@/lib/product";
import {
  createLocalPayment,
  getLocalPaymentProvider,
} from "@/lib/payments/local-payment";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function POST() {
  try {
    const order = await prisma.order.create({
      data: {
        invoiceNo: generateInvoiceNo(),
        productName: premiumPlan.name,
        totalAmount: premiumPlan.amount,
        currency: premiumPlan.currency,
        status: "PENDING",
        paymentProvider: getLocalPaymentProvider(),
      },
    });

    try {
      const payment = await createLocalPayment({
        invoiceNo: order.invoiceNo,
        productName: order.productName,
        amount: order.totalAmount,
        currency: order.currency,
      });

      await prisma.order.update({
        where: { id: order.id },
        data: {
          paymentToken: payment.paymentToken,
          paymentTransactionId: payment.transactionId,
          paymentReference: payment.referenceNo,
          providerResponseCode: payment.responseCode,
          providerResponseDesc: payment.responseDesc,
          rawProviderResponse: toPrismaJson(payment.rawProviderResponse),
        },
      });

      return NextResponse.json({
        orderId: order.id,
        invoiceNo: order.invoiceNo,
        paymentToken: payment.paymentToken,
        redirectUrl: payment.redirectUrl,
        deeplink: payment.deeplink,
      });
    } catch (error) {
      await prisma.order.update({
        where: { id: order.id },
        data: {
          status: "FAILED",
          rawProviderResponse: toPrismaJson({
            message:
              error instanceof Error
                ? error.message
                : "Payment provider request failed",
          }),
        },
      });

      throw error;
    }
  } catch (error) {
    if (process.env.NODE_ENV !== "production") {
      console.error("Failed to create local payment", error);
    }

    return NextResponse.json(
      { error: "Unable to create local payment" },
      { status: 500 },
    );
  }
}

function generateInvoiceNo() {
  const timestamp = new Date().toISOString().replace(/\D/g, "").slice(0, 14);
  const random = crypto.randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase();

  return `INV-${timestamp}-${random}`;
}

function toPrismaJson(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value ?? null)) as Prisma.InputJsonValue;
}
