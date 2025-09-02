// src/test-prisma.ts
import db from "./lib/prisma";

async function main() {
  console.log("🚀 Prisma Soft Delete Test");

  // 1️⃣ Create a user
  const user = await db.user.create({
    data: {
      username: "TestUser",
      email: "TestUser@example.com",
      passwordHash: "hashedpassword",
    },
  });
  console.log("✅ Created user:", user);

  // 2️⃣ Soft-delete the user
  const softDeleted = await db.user.delete({
    where: { id: user.id },
  });
  console.log("🗑️ Soft-deleted user:", softDeleted);

  // 3️⃣ Try to fetch (should NOT return, because deletedAt != null)
  const shouldBeNull = await db.user.findUnique({
    where: { id: user.id },
  });
  console.log("🔍 Fetch after soft delete (expect null):", shouldBeNull);

  // 4️⃣ Fetch including deleted
  const withDeleted = await db.user.findUniqueWithDeleted({
    where: { id: user.id },
  });
  console.log("👻 Fetch including deleted:", withDeleted);

  // 5️⃣ Restore the user
  const restored = await db.user.restore({ id: user.id });
  console.log("♻️ Restored user:", restored);

  // 6️⃣ Hard-delete user permanently
  const hardDeleted = await db.user.deleteHard({
    where: { id: user.id },
  });
  console.log("💀 Hard-deleted user:", hardDeleted);
}

main()
  .catch((err) => {
    console.error("❌ Error:", err);
  })
  .finally(async () => {
    await db.$disconnect();
  });
