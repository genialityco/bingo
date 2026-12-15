import { auth } from "../firebase-config";
import {
  signInAnonymously,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  GoogleAuthProvider,
  linkWithCredential,
  linkWithPopup,
  sendPasswordResetEmail,
  signInWithCredential,
  signInWithPopup,
  signOut,
  updateProfile,
} from "firebase/auth";

// Las funciones lanzan el error de Firebase: la UI lo traduce con
// utils/authErrors.js para mostrar un mensaje útil.

// Jugador: sesión anónima con su nombre visible. Si ya tiene sesión, solo
// actualiza el nombre.
export const loginAsPlayer = async (displayName) => {
  const user = auth.currentUser || (await signInAnonymously(auth)).user;
  if (user.displayName !== displayName) {
    await updateProfile(user, { displayName });
  }
  return user;
};

// Organizador: si venía jugando como invitado, se convierte esa sesión en su
// cuenta (conserva el mismo uid y sus cartones). Si no, se crea una nueva.
export const registerOrganizer = async (name, email, password) => {
  const current = auth.currentUser;
  let user;
  if (current?.isAnonymous) {
    const credential = EmailAuthProvider.credential(email, password);
    user = (await linkWithCredential(current, credential)).user;
  } else {
    user = (await createUserWithEmailAndPassword(auth, email, password)).user;
  }
  await updateProfile(user, { displayName: name });
  // Fuerza un token nuevo: el anterior decía "anonymous".
  await user.getIdToken(true);
  return user;
};

export const loginOrganizer = async (email, password) => {
  const result = await signInWithEmailAndPassword(auth, email, password);
  return result.user;
};

// Organizador con Google: sirve igual para registrarse que para ingresar. Como en
// registerOrganizer, un invitado conserva su uid y sus cartones al crear la cuenta.
export const continueWithGoogle = async () => {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });

  const current = auth.currentUser;
  if (!current?.isAnonymous) return (await signInWithPopup(auth, provider)).user;

  try {
    const { user } = await linkWithPopup(current, provider);
    const google = user.providerData.find((p) => p.providerId === provider.providerId);
    if (google?.displayName) await updateProfile(user, { displayName: google.displayName });
    // Fuerza un token nuevo: el anterior decía "anonymous".
    await user.getIdToken(true);
    return user;
  } catch (error) {
    // Ese Google ya tiene cuenta: se entra en ella sin abrir otra ventana.
    const credential =
      error.code === "auth/credential-already-in-use" && GoogleAuthProvider.credentialFromError(error);
    if (!credential) throw error;
    return (await signInWithCredential(auth, credential)).user;
  }
};

export const resetPassword = (email) => sendPasswordResetEmail(auth, email);

export const logout = () => signOut(auth);
