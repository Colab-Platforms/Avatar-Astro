-- Baseline: these objects were first created with `prisma db push`, so no migration created them and an
-- empty database could not be migrated. Every statement is a no-op where the object already exists.
-- Columns added by later migrations are deliberately left out.

DO $$ BEGIN
  CREATE TYPE "AstrologerApplicationStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'MORE_INFORMATION_REQUIRED', 'INTERVIEW_PENDING', 'APPROVED', 'REJECTED', 'WITHDRAWN', 'SUSPENDED');
EXCEPTION WHEN duplicate_object OR duplicate_table THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "AstrologerDocumentVerificationStatus" AS ENUM ('PENDING', 'UNDER_REVIEW', 'VERIFIED', 'REJECTED', 'RESUBMISSION_REQUIRED');
EXCEPTION WHEN duplicate_object OR duplicate_table THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "AstrologerDocumentScanStatus" AS ENUM ('PENDING', 'CLEAN', 'INFECTED', 'SCAN_FAILED', 'SKIPPED');
EXCEPTION WHEN duplicate_object OR duplicate_table THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "AstrologerDocumentCategory" AS ENUM ('IDENTITY', 'SUPPORTING');
EXCEPTION WHEN duplicate_object OR duplicate_table THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "AstrologerAgreementType" AS ENUM ('TERMS_AND_CONDITIONS', 'PRIVACY_NOTICE', 'VERIFICATION_CONSENT', 'PROFESSIONAL_CONDUCT_POLICY');
EXCEPTION WHEN duplicate_object OR duplicate_table THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "AstrologerInterviewOutcome" AS ENUM ('PENDING', 'PASS', 'FAIL', 'RESCHEDULE');
EXCEPTION WHEN duplicate_object OR duplicate_table THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "astrologer_applications" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "attempt_number" INTEGER NOT NULL DEFAULT 1,
    "status" "AstrologerApplicationStatus" NOT NULL DEFAULT 'DRAFT',
    "full_legal_name" TEXT,
    "display_name" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "city" TEXT,
    "state" TEXT,
    "country" TEXT,
    "bio" TEXT,
    "profile_photo_url" TEXT,
    "profile_photo_public_id" TEXT,
    "years_of_experience" INTEGER,
    "education_background" TEXT,
    "certifications_text" TEXT,
    "professional_intro" TEXT,
    "consultation_experience" TEXT,
    "areas_of_expertise" TEXT,
    "languages" TEXT[],
    "requirements_snapshot" JSONB,
    "submitted_at" TIMESTAMP(3),
    "locked_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3),

    CONSTRAINT "astrologer_applications_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "astrologer_specialty_options" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3),

    CONSTRAINT "astrologer_specialty_options_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "astrologer_application_specialties" (
    "id" TEXT NOT NULL,
    "application_id" TEXT NOT NULL,
    "specialty_option_id" TEXT NOT NULL,
    "is_primary" BOOLEAN NOT NULL DEFAULT false,
    "custom_label" TEXT,

    CONSTRAINT "astrologer_application_specialties_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "astrologer_document_requirements" (
    "id" TEXT NOT NULL,
    "group" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "category" "AstrologerDocumentCategory" NOT NULL,
    "accepted_mime_types" TEXT[],
    "max_size_mb" INTEGER NOT NULL DEFAULT 10,
    "is_required" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3),

    CONSTRAINT "astrologer_document_requirements_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "astrologer_documents" (
    "id" TEXT NOT NULL,
    "application_id" TEXT NOT NULL,
    "requirement_id" TEXT,
    "file_name" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "storage_public_id" TEXT NOT NULL,
    "storage_resource_type" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "is_current" BOOLEAN NOT NULL DEFAULT true,
    "verification_status" "AstrologerDocumentVerificationStatus" NOT NULL DEFAULT 'PENDING',
    "scan_status" "AstrologerDocumentScanStatus" NOT NULL DEFAULT 'PENDING',
    "scanned_at" TIMESTAMP(3),
    "scan_detail" TEXT,
    "reviewed_by_id" TEXT,
    "reviewed_at" TIMESTAMP(3),
    "rejection_reason" TEXT,
    "review_notes" TEXT,
    "retention_deleted_at" TIMESTAMP(3),
    "uploaded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3),

    CONSTRAINT "astrologer_documents_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "astrologer_application_status_history" (
    "id" TEXT NOT NULL,
    "application_id" TEXT NOT NULL,
    "from_status" "AstrologerApplicationStatus",
    "to_status" "AstrologerApplicationStatus" NOT NULL,
    "actor_user_id" TEXT,
    "reason" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "astrologer_application_status_history_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "astrologer_application_notes" (
    "id" TEXT NOT NULL,
    "application_id" TEXT NOT NULL,
    "author_id" TEXT NOT NULL,
    "note" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "astrologer_application_notes_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "astrologer_agreement_acceptances" (
    "id" TEXT NOT NULL,
    "application_id" TEXT NOT NULL,
    "agreement_type" "AstrologerAgreementType" NOT NULL,
    "version" TEXT NOT NULL,
    "accepted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ip_address" TEXT,

    CONSTRAINT "astrologer_agreement_acceptances_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "astrologer_interviews" (
    "id" TEXT NOT NULL,
    "application_id" TEXT NOT NULL,
    "is_required" BOOLEAN NOT NULL DEFAULT true,
    "is_waived" BOOLEAN NOT NULL DEFAULT false,
    "scheduled_at" TIMESTAMP(3),
    "conducted_at" TIMESTAMP(3),
    "communication_score" INTEGER,
    "domain_knowledge_score" INTEGER,
    "professional_conduct_score" INTEGER,
    "outcome" "AstrologerInterviewOutcome" NOT NULL DEFAULT 'PENDING',
    "notes" TEXT,
    "created_by_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3),

    CONSTRAINT "astrologer_interviews_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "astrologer_profiles" (
    "id" TEXT NOT NULL,
    "application_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "bio" TEXT,
    "profile_photo_url" TEXT,
    "profile_photo_public_id" TEXT,
    "years_of_experience" INTEGER,
    "languages" TEXT[],
    "specialty_labels" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "price_per_minute" INTEGER,
    "rating" DOUBLE PRECISION,
    "consultations_count" INTEGER NOT NULL DEFAULT 0,
    "recognition" TEXT,
    "gallery_urls" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "qualifications" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "is_demo" BOOLEAN NOT NULL DEFAULT false,
    "is_published" BOOLEAN NOT NULL DEFAULT false,
    "published_at" TIMESTAMP(3),
    "suspended_at" TIMESTAMP(3),
    "suspension_reason" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3),

    CONSTRAINT "astrologer_profiles_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "astrologer_applications_user_id_idx" ON "astrologer_applications"("user_id");

CREATE INDEX IF NOT EXISTS "astrologer_applications_status_idx" ON "astrologer_applications"("status");

CREATE UNIQUE INDEX IF NOT EXISTS "astrologer_applications_user_id_attempt_number_key" ON "astrologer_applications"("user_id", "attempt_number");

CREATE UNIQUE INDEX IF NOT EXISTS "astrologer_specialty_options_key_key" ON "astrologer_specialty_options"("key");

CREATE INDEX IF NOT EXISTS "astrologer_application_specialties_application_id_idx" ON "astrologer_application_specialties"("application_id");

CREATE UNIQUE INDEX IF NOT EXISTS "astrologer_application_specialties_application_id_specialty_key" ON "astrologer_application_specialties"("application_id", "specialty_option_id");

CREATE UNIQUE INDEX IF NOT EXISTS "astrologer_document_requirements_key_key" ON "astrologer_document_requirements"("key");

CREATE INDEX IF NOT EXISTS "astrologer_document_requirements_group_idx" ON "astrologer_document_requirements"("group");

CREATE INDEX IF NOT EXISTS "astrologer_documents_application_id_idx" ON "astrologer_documents"("application_id");

CREATE INDEX IF NOT EXISTS "astrologer_documents_requirement_id_idx" ON "astrologer_documents"("requirement_id");

CREATE INDEX IF NOT EXISTS "astrologer_application_status_history_application_id_idx" ON "astrologer_application_status_history"("application_id");

CREATE INDEX IF NOT EXISTS "astrologer_application_notes_application_id_idx" ON "astrologer_application_notes"("application_id");

CREATE UNIQUE INDEX IF NOT EXISTS "astrologer_agreement_acceptances_application_id_agreement_t_key" ON "astrologer_agreement_acceptances"("application_id", "agreement_type");

CREATE INDEX IF NOT EXISTS "astrologer_interviews_application_id_idx" ON "astrologer_interviews"("application_id");

CREATE UNIQUE INDEX IF NOT EXISTS "astrologer_profiles_application_id_key" ON "astrologer_profiles"("application_id");

CREATE UNIQUE INDEX IF NOT EXISTS "astrologer_profiles_user_id_key" ON "astrologer_profiles"("user_id");

CREATE UNIQUE INDEX IF NOT EXISTS "astrologer_profiles_slug_key" ON "astrologer_profiles"("slug");

CREATE INDEX IF NOT EXISTS "astrologer_profiles_is_published_idx" ON "astrologer_profiles"("is_published");

DO $$ BEGIN
  ALTER TABLE "astrologer_applications" ADD CONSTRAINT "astrologer_applications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object OR duplicate_table THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "astrologer_application_specialties" ADD CONSTRAINT "astrologer_application_specialties_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "astrologer_applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object OR duplicate_table THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "astrologer_application_specialties" ADD CONSTRAINT "astrologer_application_specialties_specialty_option_id_fkey" FOREIGN KEY ("specialty_option_id") REFERENCES "astrologer_specialty_options"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object OR duplicate_table THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "astrologer_documents" ADD CONSTRAINT "astrologer_documents_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "astrologer_applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object OR duplicate_table THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "astrologer_documents" ADD CONSTRAINT "astrologer_documents_requirement_id_fkey" FOREIGN KEY ("requirement_id") REFERENCES "astrologer_document_requirements"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object OR duplicate_table THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "astrologer_application_status_history" ADD CONSTRAINT "astrologer_application_status_history_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "astrologer_applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object OR duplicate_table THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "astrologer_application_notes" ADD CONSTRAINT "astrologer_application_notes_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "astrologer_applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object OR duplicate_table THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "astrologer_agreement_acceptances" ADD CONSTRAINT "astrologer_agreement_acceptances_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "astrologer_applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object OR duplicate_table THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "astrologer_interviews" ADD CONSTRAINT "astrologer_interviews_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "astrologer_applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object OR duplicate_table THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "astrologer_profiles" ADD CONSTRAINT "astrologer_profiles_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "astrologer_applications"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object OR duplicate_table THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "astrologer_profiles" ADD CONSTRAINT "astrologer_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object OR duplicate_table THEN NULL;
END $$;
