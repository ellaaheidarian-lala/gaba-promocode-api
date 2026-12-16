CREATE TABLE "PromoCode" (
  "id" UUID NOT NULL PRIMARY KEY,
  "code" TEXT NOT NULL UNIQUE,
  "discount" INTEGER NOT NULL CHECK ("discount" BETWEEN 1 AND 100),
  "activationLimit" INTEGER NOT NULL CHECK ("activationLimit" > 0),
  "activationCount" INTEGER NOT NULL DEFAULT 0,
  "expiresAt" TIMESTAMPTZ(3) NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "activation_count_bounds" CHECK ("activationCount" BETWEEN 0 AND "activationLimit")
);
CREATE INDEX "PromoCode_createdAt_id_idx" ON "PromoCode"("createdAt", "id");
CREATE TABLE "Activation" (
  "id" UUID NOT NULL PRIMARY KEY,
  "promoCodeId" UUID NOT NULL REFERENCES "PromoCode"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "email" TEXT NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Activation_promoCodeId_email_key" UNIQUE ("promoCodeId", "email")
);
