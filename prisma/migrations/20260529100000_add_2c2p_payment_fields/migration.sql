-- AlterTable
ALTER TABLE "Order"
ADD COLUMN "providerResponseCode" TEXT,
ADD COLUMN "providerResponseDesc" TEXT,
ADD COLUMN "paidAt" TIMESTAMP(3);

ALTER TABLE "Order" ALTER COLUMN "paymentProvider" SET DEFAULT '2C2P_KBZPAY';
