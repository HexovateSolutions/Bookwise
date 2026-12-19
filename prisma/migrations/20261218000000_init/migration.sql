CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TYPE "Role" AS ENUM ('CUSTOMER', 'STYLIST', 'ADMIN');
CREATE TYPE "BookingStatus" AS ENUM ('PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED', 'NO_SHOW');
CREATE TYPE "PaymentStatus" AS ENUM ('PAYMENT_DUE_AT_SALON', 'PAID_AT_SALON');
CREATE TYPE "ServiceCategory" AS ENUM ('HAIR', 'SKIN', 'NAILS', 'MAKEUP');

CREATE TABLE "User" (
  "id" TEXT PRIMARY KEY, "name" TEXT NOT NULL, "email" TEXT NOT NULL UNIQUE,
  "phone" TEXT, "image" TEXT, "bio" TEXT, "passwordHash" TEXT NOT NULL,
  "role" "Role" NOT NULL DEFAULT 'CUSTOMER', "emailVerified" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE TABLE "Service" (
  "id" TEXT PRIMARY KEY, "name" TEXT NOT NULL, "slug" TEXT NOT NULL UNIQUE,
  "category" "ServiceCategory" NOT NULL, "description" TEXT NOT NULL,
  "includes" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[], "preparation" TEXT,
  "durationMinutes" INTEGER NOT NULL, "price" DECIMAL(10,2) NOT NULL,
  "priceEstimate" BOOLEAN NOT NULL DEFAULT false, "photoUrl" TEXT,
  "active" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE TABLE "StylistService" (
  "stylistId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
  "serviceId" TEXT NOT NULL REFERENCES "Service"("id") ON DELETE CASCADE,
  PRIMARY KEY ("stylistId", "serviceId")
);
CREATE INDEX "StylistService_serviceId_idx" ON "StylistService"("serviceId");
CREATE TABLE "WorkingHour" (
  "id" TEXT PRIMARY KEY, "stylistId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
  "weekday" INTEGER NOT NULL, "startMin" INTEGER NOT NULL, "endMin" INTEGER NOT NULL,
  "breakStartMin" INTEGER, "breakEndMin" INTEGER, "active" BOOLEAN NOT NULL DEFAULT true,
  UNIQUE ("stylistId", "weekday")
);
CREATE INDEX "WorkingHour_weekday_active_idx" ON "WorkingHour"("weekday", "active");
CREATE TABLE "TimeOff" (
  "id" TEXT PRIMARY KEY, "stylistId" TEXT REFERENCES "User"("id") ON DELETE CASCADE,
  "startsAt" TIMESTAMP(3) NOT NULL, "endsAt" TIMESTAMP(3) NOT NULL, "reason" TEXT NOT NULL
);
CREATE INDEX "TimeOff_stylistId_startsAt_endsAt_idx" ON "TimeOff"("stylistId", "startsAt", "endsAt");
CREATE TABLE "SalonSettings" (
  "id" INTEGER PRIMARY KEY DEFAULT 1, "name" TEXT NOT NULL DEFAULT 'BookWise Salon',
  "timezone" TEXT NOT NULL DEFAULT 'America/Los_Angeles', "currency" TEXT NOT NULL DEFAULT 'USD',
  "address" TEXT NOT NULL DEFAULT '', "phone" TEXT NOT NULL DEFAULT '', "email" TEXT NOT NULL DEFAULT '',
  "openingHours" JSONB NOT NULL DEFAULT '{}', "bookingLeadMinutes" INTEGER NOT NULL DEFAULT 60,
  "bookingWindowDays" INTEGER NOT NULL DEFAULT 60, "cancellationHours" INTEGER NOT NULL DEFAULT 24,
  "slotIntervalMinutes" INTEGER NOT NULL DEFAULT 15, "bufferMinutes" INTEGER NOT NULL DEFAULT 0,
  "manualApproval" BOOLEAN NOT NULL DEFAULT false,
  "cancellationPolicy" TEXT NOT NULL DEFAULT 'Please cancel at least 24 hours before your appointment.',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE TABLE "Appointment" (
  "id" TEXT PRIMARY KEY, "reference" TEXT NOT NULL UNIQUE,
  "customerId" TEXT NOT NULL REFERENCES "User"("id"),
  "stylistId" TEXT REFERENCES "User"("id"), "serviceId" TEXT NOT NULL REFERENCES "Service"("id"),
  "startsAt" TIMESTAMP(3) NOT NULL, "endsAt" TIMESTAMP(3) NOT NULL,
  "status" "BookingStatus" NOT NULL DEFAULT 'CONFIRMED',
  "quotedPrice" DECIMAL(10,2) NOT NULL,
  "paymentStatus" "PaymentStatus" NOT NULL DEFAULT 'PAYMENT_DUE_AT_SALON',
  "customerNote" TEXT, "cancellationReason" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "Appointment_customerId_startsAt_idx" ON "Appointment"("customerId", "startsAt");
CREATE INDEX "Appointment_stylistId_startsAt_endsAt_idx" ON "Appointment"("stylistId", "startsAt", "endsAt");
CREATE INDEX "Appointment_status_startsAt_idx" ON "Appointment"("status", "startsAt");
ALTER TABLE "Appointment" ADD CONSTRAINT "Appointment_no_overlapping_active_bookings"
  EXCLUDE USING GIST ("stylistId" WITH =, tsrange("startsAt", "endsAt", '[)') WITH &&)
  WHERE ("stylistId" IS NOT NULL AND "status" IN ('PENDING', 'CONFIRMED'));

CREATE TABLE "AuditLog" (
  "id" TEXT PRIMARY KEY, "actorId" TEXT REFERENCES "User"("id") ON DELETE SET NULL,
  "action" TEXT NOT NULL, "entity" TEXT NOT NULL, "entityId" TEXT NOT NULL,
  "details" JSONB, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "AuditLog_entity_entityId_createdAt_idx" ON "AuditLog"("entity", "entityId", "createdAt");
CREATE INDEX "AuditLog_actorId_createdAt_idx" ON "AuditLog"("actorId", "createdAt");
CREATE TABLE "PasswordReset" (
  "id" TEXT PRIMARY KEY, "email" TEXT NOT NULL, "tokenHash" TEXT NOT NULL UNIQUE,
  "expiresAt" TIMESTAMP(3) NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "PasswordReset_email_expiresAt_idx" ON "PasswordReset"("email", "expiresAt");
CREATE TABLE "RateLimit" (
  "key" TEXT PRIMARY KEY, "count" INTEGER NOT NULL DEFAULT 0, "resetAt" TIMESTAMP(3) NOT NULL
);
CREATE TABLE "AccountDeletionRequest" (
  "id" TEXT PRIMARY KEY, "userId" TEXT NOT NULL UNIQUE REFERENCES "User"("id") ON DELETE CASCADE,
  "status" TEXT NOT NULL DEFAULT 'OPEN', "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "handledAt" TIMESTAMP(3)
);
CREATE INDEX "AccountDeletionRequest_status_createdAt_idx" ON "AccountDeletionRequest"("status", "createdAt");
INSERT INTO "SalonSettings" ("id", "updatedAt") VALUES (1, CURRENT_TIMESTAMP);
