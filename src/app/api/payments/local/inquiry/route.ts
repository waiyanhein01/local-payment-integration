import { NextResponse } from "next/server";

import { Prisma } from "@/generated/prisma/client";
import { inquiryLocalPayment } from "@/lib/payments/local-payment";
import { inquiryRequestSchema } from "@/lib/payments/types";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const requestBody = await request.json().catch(() => null);
    const parsedBody = inquiryRequestSchema.safeParse(requestBody);

    if (!parsedBody.success) {
      return NextResponse.json(
        { error: "orderId or invoiceNo is required" },
        { status: 400 },
      );
    }

    const body = parsedBody.data;
    const order = body.invoiceNo
      ? await prisma.order.findUnique({ where: { invoiceNo: body.invoiceNo } })
      : await prisma.order.findUnique({ where: { id: body.orderId ?? "" } });

    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    if (order.status === "PAID") {
      return NextResponse.json(formatOrderResponse(order));
    }

    const verifiedPayment = await inquiryLocalPayment({ invoiceNo: order.invoiceNo });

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

    return NextResponse.json(formatOrderResponse(updatedOrder));
  } catch (error) {
    if (process.env.NODE_ENV !== "production") {
      console.error("Failed to inquire local payment", error);
    }

    const message =
      error instanceof Error ? error.message : "Unable to inquire payment";

    return NextResponse.json({ error: message }, { status: 500 });
  }
}

function formatOrderResponse(order: {
  id: string;
  invoiceNo: string;
  status: string;
  paymentProvider: string;
  paymentTransactionId: string | null;
  paymentReference: string | null;
}) {
  return {
    invoiceNo: order.invoiceNo,
    orderId: order.id,
    status: order.status,
    paymentProvider: order.paymentProvider,
    paymentTransactionId: order.paymentTransactionId,
    paymentReference: order.paymentReference,
  };
}

function toPrismaJson(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value ?? null)) as Prisma.InputJsonValue;
}
