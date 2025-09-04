// test-prisma.ts
import { db } from "./prisma";

async function main() {
  console.log("🚀 Prisma Test Started");

  // 1. Create a User
  const user = await db.model.user.create({
    data: {
      username: "TestUser",
      email: "TestUser@Example.com",
      passwordHash: "hashed-password",
      role: "DONOR",
    },
  });
  console.log("✅ Created User:", user);

  // 2. Create a Donation with Food
  const donation = await db.model.donation.create({
    data: {
      donorId: user.id,
      status: "PENDING",
      foods: {
        create: [
          { name: "Rice", quantity: 5, unit: "kg" },
          { name: "Bread", quantity: 10, unit: "pcs" },
        ],
      },
    },
    include: { foods: true },
  });
  console.log("✅ Created Donation with Foods:", donation);

  // 3. Find User (normalized usernameLower + emailLower should be set)
  const foundUser = await db.model.user.findUnique({
    where: { id: user.id },
  });
  console.log("🔍 Found User:", foundUser);

  // 4. Soft-delete the User
  await db.model.user.delete({ where: { id: user.id } });
  const afterDelete = await db.model.user.findUnique({
    where: { id: user.id },
  });
  console.log("🗑️ After Soft Delete (should be null):", afterDelete);

  // 5. Restore the User
  const restored = await db.model.user.restore({ id: user.id });
  console.log("♻️ Restored User:", restored);

  // 6. Fetch Donations (soft-delete filter active)
  const donations = await db.model.donation.findMany();
  console.log("📦 All Donations:", donations);

  console.log("✅ Prisma Test Completed");
}

main()
  .catch((err) => {
    console.error("❌ Error in Prisma Test:", err);
  })
  .finally(async () => {
    await db.$disconnect();
  });
