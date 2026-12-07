-- RenameIndex
ALTER INDEX "payment_checkoutSessionId_key" RENAME TO "payment_providerCheckoutId_key";

-- RenameIndex
ALTER INDEX "payment_paymongoPaymentId_key" RENAME TO "payment_providerPaymentId_key";
