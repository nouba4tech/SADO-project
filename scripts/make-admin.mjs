// Donne (ou retire) le rôle administrateur à un compte existant.
//   npm run make-admin -- adresse@exemple.com
//   npm run make-admin -- adresse@exemple.com --remove
import { PrismaClient } from "@prisma/client";

const email = process.argv[2]?.trim().toLowerCase();
if (!email || email.startsWith("--")) {
  console.error("Usage : npm run make-admin -- adresse@exemple.com [--remove]");
  process.exit(1);
}
const role = process.argv.includes("--remove") ? "USER" : "ADMIN";
const prisma = new PrismaClient();
const { count } = await prisma.user.updateMany({ where: { email }, data: { role } });
await prisma.$disconnect();
if (count === 0) {
  console.error(`Aucun compte avec l'adresse ${email} : inscrivez-vous d'abord sur le site.`);
  process.exit(1);
}
console.log(`${email} a maintenant le rôle ${role}.`);
