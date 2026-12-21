import prisma from "../../prisma.js";

/**
 * Seeds everything the astrologer-onboarding domain needs before it can be used:
 *   - the ASTROLOGER Role row (granted to a user only on application approval — see
 *     astrologerAdmin.service.ts; nothing here grants it to anyone)
 *   - starter specialty options (editable afterward from SUPERADMIN → Astrologers → Settings)
 *   - starter document requirements (same — editable afterward, not hardcoded elsewhere)
 *
 * Idempotent: every write is an upsert, safe to re-run.
 *
 *   npm run db:seed:astrologer
 */

const SPECIALTIES: { key: string; label: string; sortOrder: number }[] = [
  { key: "vedic_astrology", label: "Vedic Astrology", sortOrder: 10 },
  { key: "tarot_reading", label: "Tarot Reading", sortOrder: 20 },
  { key: "numerology", label: "Numerology", sortOrder: 30 },
  { key: "palmistry", label: "Palmistry", sortOrder: 40 },
  { key: "vastu", label: "Vastu", sortOrder: 50 },
  { key: "lal_kitab", label: "Lal Kitab", sortOrder: 60 },
  { key: "kundali_analysis", label: "Kundali Analysis", sortOrder: 70 },
  { key: "relationship_guidance", label: "Relationship Guidance", sortOrder: 80 },
  { key: "career_guidance", label: "Career Guidance", sortOrder: 90 },
  { key: "other", label: "Other", sortOrder: 100 },
];

const IDENTITY_MIME = ["application/pdf", "image/jpeg", "image/png"];

const DOCUMENT_REQUIREMENTS: {
  group: string;
  key: string;
  label: string;
  category: "IDENTITY" | "SUPPORTING";
  isRequired: boolean;
  sortOrder: number;
}[] = [
  // The only required document. PDF, JPG or PNG are accepted.
  { group: "IDENTITY_PROOF", key: "identity_aadhaar", label: "Aadhaar Card", category: "IDENTITY", isRequired: true, sortOrder: 10 },
  // Optional supporting documents.
  { group: "EXPERIENCE_LETTER", key: "experience_letter", label: "Experience Letter", category: "SUPPORTING", isRequired: false, sortOrder: 20 },
  { group: "OTHER_SUPPORTING", key: "other_supporting", label: "Other Supporting Document", category: "SUPPORTING", isRequired: false, sortOrder: 30 },
];

// Earlier requirement slots, now retired. They are deactivated (never deleted) so existing uploads stay linked.
const RETIRED_DOCUMENT_KEYS = [
  "identity_passport", "identity_driving_licence", "identity_voter_id", "experience_declaration",
  "astrology_certificate", "training_certificate", "education_qualification",
];

async function main() {
  await prisma.role.upsert({
    where: { name: "ASTROLOGER" },
    update: {},
    create: { name: "ASTROLOGER", description: "Granted on astrologer application approval. Coexists with the USER role; never implies ADMIN/SUPERADMIN access." },
  });
  console.log("✓ ASTROLOGER role row ready");

  for (const s of SPECIALTIES) {
    await prisma.astrologerSpecialtyOption.upsert({
      where: { key: s.key },
      update: { label: s.label, sortOrder: s.sortOrder },
      create: { key: s.key, label: s.label, sortOrder: s.sortOrder },
    });
  }
  console.log(`✓ ${SPECIALTIES.length} specialty options ready`);

  for (const d of DOCUMENT_REQUIREMENTS) {
    await prisma.astrologerDocumentRequirement.upsert({
      where: { key: d.key },
      update: { group: d.group, label: d.label, category: d.category, isRequired: d.isRequired, sortOrder: d.sortOrder, acceptedMimeTypes: IDENTITY_MIME, isActive: true },
      create: { group: d.group, key: d.key, label: d.label, category: d.category, isRequired: d.isRequired, sortOrder: d.sortOrder, acceptedMimeTypes: IDENTITY_MIME },
    });
  }
  await prisma.astrologerDocumentRequirement.updateMany({ where: { key: { in: RETIRED_DOCUMENT_KEYS } }, data: { isActive: false } });
  console.log(`✓ ${DOCUMENT_REQUIREMENTS.length} document requirements ready, ${RETIRED_DOCUMENT_KEYS.length} retired`);
}

main()
  .catch((error) => {
    console.error("Failed:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
