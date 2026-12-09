// Traduce los códigos de error de Firebase Auth a mensajes para el usuario.
const MESSAGES = {
  "auth/email-already-in-use": "Ya existe una cuenta con ese correo. Inicia sesión.",
  "auth/credential-already-in-use": "Ya existe una cuenta con ese correo. Inicia sesión.",
  "auth/invalid-email": "El correo no es válido.",
  "auth/weak-password": "La contraseña debe tener al menos 6 caracteres.",
  "auth/invalid-credential": "Correo o contraseña incorrectos.",
  "auth/wrong-password": "Correo o contraseña incorrectos.",
  "auth/user-not-found": "Correo o contraseña incorrectos.",
  "auth/too-many-requests": "Demasiados intentos. Espera un momento e inténtalo de nuevo.",
  "auth/network-request-failed": "Sin conexión. Revisa tu internet.",
  "auth/operation-not-allowed": "Este método de acceso no está habilitado en Firebase.",
};

export function authErrorMessage(error) {
  return MESSAGES[error?.code] || "Algo salió mal. Inténtalo de nuevo.";
}
