const crypto = require("crypto");

// Sin 0/O ni 1/I/L: los códigos se dictan en voz alta y se escriben a mano.
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

function randomCode(length) {
  let code = "";
  for (let i = 0; i < length; i++) code += ALPHABET[crypto.randomInt(ALPHABET.length)];
  return code;
}

// Genera un código que no exista todavía en `Model.field`.
async function uniqueCode(Model, field, length = 6) {
  for (let attempt = 0; attempt < 10; attempt++) {
    const code = randomCode(length);
    if (!(await Model.exists({ [field]: code }))) return code;
  }
  throw new Error("No se pudo generar un código único.");
}

module.exports = { uniqueCode };
