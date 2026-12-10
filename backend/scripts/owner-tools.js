// Herramientas de administración de dueños y catálogo.
//
// Uso (desde backend/, con el .env configurado):
//   node scripts/owner-tools.js assign <correo>        Asigna al organizador los bingos y
//                                                      plantillas que no tienen dueño.
//   node scripts/owner-tools.js publish <templateId>   Agrega una plantilla al catálogo público.
//   node scripts/owner-tools.js unpublish <templateId> La quita del catálogo.
//   node scripts/owner-tools.js catalog                Lista las plantillas del catálogo.
//
// Las figuras sin dueño ya son catálogo y no necesitan migración.

require("@babel/register");
require("dotenv").config();
require("dotenv").config({ path: `.env.${process.env.NODE_ENV}` });

const mongoose = require("mongoose");
const auth = require("../src/config/firebase/admin").default;
const Bingo = require("../src/models/bingo").default;
const BingoTemplate = require("../src/models/bingoTemplate").default;

const NO_OWNER = { $or: [{ creator_id: null }, { creator_id: { $exists: false } }] };

async function assign(email) {
  const user = await auth.getUserByEmail(email);
  if (!user.email || user.providerData.length === 0) {
    throw new Error(`${email} no es una cuenta de organizador.`);
  }
  const bingos = await Bingo.updateMany(NO_OWNER, { $set: { creator_id: user.uid } });
  // Las plantillas existentes pasan a ser personales; el catálogo se arma con `publish`.
  const templates = await BingoTemplate.updateMany(NO_OWNER, {
    $set: { creator_id: user.uid, is_public: false },
  });
  console.log(`Asignados a ${email} (${user.uid}):`);
  console.log(`  bingos: ${bingos.modifiedCount}`);
  console.log(`  plantillas: ${templates.modifiedCount}`);
}

async function setPublic(id, value) {
  const template = await BingoTemplate.findByIdAndUpdate(
    id,
    { $set: { is_public: value } },
    { returnDocument: "after" }
  ).lean();
  if (!template) throw new Error(`Plantilla ${id} no encontrada.`);
  console.log(`"${template.name}" ${value ? "agregada al" : "quitada del"} catálogo.`);
}

async function catalog() {
  const templates = await BingoTemplate.find({ is_public: true }, { name: 1 }).lean();
  if (templates.length === 0) console.log("El catálogo está vacío.");
  for (const t of templates) console.log(`  ${t._id}  ${t.name}`);
}

async function main() {
  const [command, arg] = process.argv.slice(2);
  const commands = {
    assign: () => assign(arg),
    publish: () => setPublic(arg, true),
    unpublish: () => setPublic(arg, false),
    catalog,
  };
  if (!commands[command] || (command !== "catalog" && !arg)) {
    console.log("Uso: node scripts/owner-tools.js <assign <correo>|publish <id>|unpublish <id>|catalog>");
    process.exit(1);
  }
  await mongoose.connect(process.env.DB_URI);
  try {
    await commands[command]();
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((err) => {
  console.error("Error:", err.message);
  process.exit(1);
});
