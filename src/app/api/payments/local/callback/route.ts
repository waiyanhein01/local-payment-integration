import { NextResponse } from "next/server";
import { ZodError } from "zod";

import { Prisma } from "@/generated/prisma/client";
import { verifyLocalPaymentCallback } from "@/lib/payments/local-payment";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const rawBody = await request.text();
    let verifiedPayment;

    try {
      const payload = rawBody ? JSON.parse(rawBody) : {};
      verifiedPayment = await verifyLocalPaymentCallback(payload);
    } catch (error) {
      if (isBadCallback(error)) {
        return NextResponse.json({ error: "Invalid callback" }, { status: 400 });
      }

      throw error;
    }

    const order = await prisma.order.findUnique({
      where: { invoiceNo: verifiedPayment.invoiceNo },
    });

    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    if (order.status === "PAID") {
      return NextResponse.json({
        received: true,
        invoiceNo: order.invoiceNo,
        status: order.status,
      });
    }

    if (
      verifiedPayment.status === "PAID" &&
      verifiedPayment.amount !== undefined &&
      verifiedPayment.amount !== order.totalAmount
    ) {
      return NextResponse.json({ error: "Payment amount mismatch" }, { status: 400 });
    }

    if (
      verifiedPayment.status === "PAID" &&
      verifiedPayment.currency &&
      verifiedPayment.currency.toUpperCase() !== order.currency.toUpperCase()
    ) {
      return NextResponse.json(
        { error: "Payment currency mismatch" },
        { status: 400 },
      );
    }

    const updatedOrder = await prisma.order.update({
      where: { id: order.id },
      data: {
        status: verifiedPayment.status,
        paymentTransactionId: verifiedPayment.transactionId,
        paymentReference: verifiedPayment.referenceNo,
        providerResponseCode: verifiedPayment.responseCode,
        providerResponseDesc: verifiedPayment.responseDesc,
        rawProviderResponse: toPrismaJson(verifiedPayment.rawProviderResponse),
        paidAt: verifiedPayment.status === "PAID" ? new Date() : order.paidAt,
      },
    });

    return NextResponse.json({
      received: true,
      invoiceNo: updatedOrder.invoiceNo,
      status: updatedOrder.status,
    });
  } catch (error) {
    if (process.env.NODE_ENV !== "production") {
      console.error("Failed to process local payment callback", error);
    }

    return NextResponse.json(
      { error: "Callback handler failed" },
      { status: 500 },
    );
  }
}

function toPrismaJson(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value ?? null)) as Prisma.InputJsonValue;
}

function isBadCallback(error: unknown) {
  if (error instanceof SyntaxError || error instanceof ZodError) {
    return true;
  }

  return error instanceof Error;
}
