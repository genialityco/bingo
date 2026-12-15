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
  "auth/popup-blocked": "El navegador bloqueó la ventana de Google. Permite las ventanas emergentes e inténtalo de nuevo.",
  "auth/unauthorized-domain": "El acceso con Google no está autorizado para este sitio web.",
  "auth/account-exists-with-different-credential": "Ya existe una cuenta con ese correo. Ingresa con tu contraseña.",
};

// El usuario cerró la ventana de Google: no es un error que haya que mostrar.
export const isAuthCancelled = (error) =>
  ["auth/popup-closed-by-user", "auth/cancelled-popup-request", "auth/user-cancelled"].includes(error?.code);

export function authErrorMessage(error) {
  return MESSAGES[error?.code] || "Algo salió mal. Inténtalo de nuevo.";
}
