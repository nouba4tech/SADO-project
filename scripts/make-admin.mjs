// Donne (ou retire) le rôle administrateur à un compte existant.
//   npm run make-admin -- adresse@exemple.com
//   npm run make-admin -- adresse@exemple.com --remove
// Téléphone et codes de secours perdus : retire la double authentification et déconnecte tout.
//   npm run make-admin -- adresse@exemple.com --reset-2fa
import { PrismaClient } from "@prisma/client";

const email = process.argv[2]?.trim().toLowerCase();
if (!email || email.startsWith("--")) {
  console.error("Usage : npm run make-admin -- adresse@exemple.com [--remove | --reset-2fa]");
  process.exit(1);
}
const role = process.argv.includes("--remove") ? "USER" : "ADMIN";
const prisma = new PrismaClient();
if (process.argv.includes("--reset-2fa")) {
  const user = await prisma.user.findUnique({ where: { email } });
  if (user) {
    await prisma.user.update({ where: { email }, data: { twoFactor: null, totpSecret: null, totpLastStep: null, recoveryCodes: [] } });
    await prisma.session.deleteMany({ where: { userId: user.id } });
  }
  await prisma.$disconnect();
  console.log(user ? `Double authentification retirée pour ${email}. Reconnectez-vous et réactivez-la.` : `Aucun compte avec l'adresse ${email}.`);
  process.exit(user ? 0 : 1);
}
const { count } = await prisma.user.updateMany({ where: { email }, data: { role } });
await prisma.$disconnect();
if (count === 0) {
  console.error(`Aucun compte avec l'adresse ${email} : inscrivez-vous d'abord sur le site.`);
  process.exit(1);
}
console.log(`${email} a maintenant le rôle ${role}.`);
