// Autenticación y permisos de la API.
//
// El frontend envía el ID token de Firebase en `Authorization: Bearer <token>`.
// - Jugadores: sesión anónima de Firebase (solo nombre).
// - Organizadores: cuenta con correo y contraseña.
// verifyIdToken valida la firma en local con certificados en caché, así que no
// hace una llamada a Firebase por petición.

const { Types } = require("mongoose");
import auth from "../config/firebase/admin";
import sendResponse from "../utils/sendResponse";

function readBearer(req) {
  const header = req.headers.authorization || "";
  const [scheme, token] = header.split(" ");
  return scheme === "Bearer" && token ? token : null;
}

async function decode(req) {
  const token = readBearer(req);
  if (!token) return null;
  const decoded = await auth.verifyIdToken(token);
  return {
    uid: decoded.uid,
    email: decoded.email || null,
    name: decoded.name || null,
    isAnonymous: decoded.firebase?.sign_in_provider === "anonymous",
  };
}

// Adjunta req.user si hay un token válido; si no, sigue sin usuario.
export async function optionalAuth(req, res, next) {
  try {
    req.user = await decode(req);
  } catch {
    req.user = null;
  }
  next();
}

// Cualquier usuario autenticado, incluidos los jugadores anónimos.
export async function requireAuth(req, res, next) {
  try {
    req.user = await decode(req);
  } catch {
    return sendResponse(res, 401, null, "Sesión inválida o expirada.");
  }
  if (!req.user) return sendResponse(res, 401, null, "Debes iniciar sesión.");
  next();
}

// Solo organizadores: cuenta registrada, no anónima.
export async function requireOrganizer(req, res, next) {
  await requireAuth(req, res, () => {
    if (req.user.isAnonymous) {
      return sendResponse(res, 403, null, "Necesitas una cuenta de organizador.");
    }
    next();
  });
}

// Exige que el documento `Model` con id `req.params[param]` pertenezca al usuario.
// Úsalo después de requireOrganizer.
export function requireOwner(Model, param = "id") {
  return async (req, res, next) => {
    const id = req.params[param];
    if (!Types.ObjectId.isValid(id)) return sendResponse(res, 404, null, "No encontrado.");
    try {
      const doc = await Model.findById(id, { creator_id: 1 }).lean();
      if (!doc) return sendResponse(res, 404, null, "No encontrado.");
      if (doc.creator_id !== req.user.uid) {
        return sendResponse(res, 403, null, "No tienes permiso sobre este recurso.");
      }
      next();
    } catch (error) {
      sendResponse(res, 500, null, error.message);
    }
  };
}

// Campos que el cliente nunca puede fijar: los pone el servidor.
export function stripProtectedFields(...extra) {
  const fields = ["creator_id", "_id", ...extra];
  return (req, res, next) => {
    if (req.body && typeof req.body === "object") {
      for (const f of fields) delete req.body[f];
    }
    next();
  };
}
