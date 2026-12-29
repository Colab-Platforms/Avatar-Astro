// Sample data for `npm run dev:local`. Adds what is missing and never changes what is there, so your own edits stay.
import bcrypt from "bcrypt";
import prisma from "../../prisma.js";

const PASSWORD = "Passw0rd1";
const PEOPLE = [
  { email: "admin@local.example.com", firstName: "Local", lastName: "Admin", role: "SUPERADMIN" },
  { email: "customer@local.example.com", firstName: "Asha", lastName: "Rao", role: "USER" },
];
const GIFTS = [
  { code: "jap_meter", title: "Digital Jap Meter", quantity: 1, imageUrl: "/images/promo/gift-jap-meter.webp", requirement: "SHIPPING_ONLY" },
  { code: "printed_kundali", title: "Printed Kundali", quantity: 5, imageUrl: "/images/promo/gift-kundli.webp", requirement: "FAMILY_BIRTH" },
  { code: "horoscope_bracelet", title: "Horoscope Bracelet", quantity: 1, imageUrl: "/images/promo/gift-bracelet.webp", requirement: "SUBSCRIBER_BIRTH" },
  { code: "shri_yantra", title: "Shri Yantra", quantity: 1, imageUrl: "/images/promo/gift-shri-yantra.webp", requirement: "SHIPPING_ONLY" },
] as const;

const [{ db }] = await prisma.$queryRaw<{ db: string }[]>`select current_database() as db`;
if (db !== "mybhagya_local") throw new Error(`REFUSING: connected to "${db}", not the local database.`);

for (const { role, ...person } of PEOPLE) {
  if (await prisma.user.findUnique({ where: { email: person.email } })) continue;
  const { id } = await prisma.role.upsert({ where: { name: role }, update: {}, create: { name: role } });
  await prisma.user.create({
    data: { ...person, password: await bcrypt.hash(PASSWORD, 10), isActive: true, isEmailVerified: true, profileCompleted: true, userRoleMappings: { create: { roleId: id } } },
  });
}

const plan = await prisma.subscriptionPlan.upsert({ where: { code: "yearly" }, update: {}, create: { code: "yearly", name: "MyBhagya Yearly", durationDays: 365 } });
if (!(await prisma.promotionalOffer.count())) {
  const now = new Date();
  await prisma.promotionalOffer.create({
    data: {
      slug: "yearly-membership",
      versions: {
        create: {
          versionNumber: 1, state: "PUBLISHED", effectiveFrom: now, publishedAt: now,
          title: "MyBhagya yearly membership", description: "A year of membership with four gifts sent to your home.",
          planId: plan.id, planName: plan.name, planDurationDays: plan.durationDays, pricePaise: 49900, purchaseLimit: 1,
          terms: "Sample text for trying things on this computer. These are not real terms.", shippingPolicy: "Sample text. This is not a real shipping policy.",
          gifts: { create: GIFTS.map((g, sortOrder) => ({ ...g, sortOrder })) },
        },
      },
    },
  });
}

console.log(`
  Local data is ready. In frontend/ run "npm run dev" and open http://localhost:8081
    Customer  ${PEOPLE[1].email}   ${PASSWORD}
    Admin     ${PEOPLE[0].email}      ${PASSWORD}
  Payments are pretend and no email is sent.
`);
await prisma.$disconnect();
