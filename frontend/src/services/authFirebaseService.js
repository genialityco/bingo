import { auth } from "../firebase-config";
import {
  signInAnonymously,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  linkWithCredential,
  sendPasswordResetEmail,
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

export const resetPassword = (email) => sendPasswordResetEmail(auth, email);

export const logout = () => signOut(auth);
