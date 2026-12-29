-- Alone in its own migration: Postgres cannot use a new enum value in the transaction that adds it.
ALTER TYPE "PaymentPurpose" ADD VALUE IF NOT EXISTS 'SUBSCRIPTION_OFFER';
