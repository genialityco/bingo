import { createContext, useContext, useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "../firebase-config";
import {
  continueWithGoogle,
  loginAsPlayer,
  loginOrganizer,
  logout,
  registerOrganizer,
  resetPassword,
} from "../services/authFirebaseService";

export const AuthContext = createContext();

// Dos tipos de sesión:
// - Jugador: anónima, solo con nombre (user.isAnonymous).
// - Organizador: cuenta con correo y contraseña o con Google (isOrganizer).
export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [userName, setUserName] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    return onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setUserName(currentUser?.displayName || null);
      setLoading(false);
    });
  }, []);

  // onAuthStateChanged no avisa cuando solo cambia el perfil o la cuenta se
  // vincula; se sincroniza a mano después de esas operaciones.
  const sync = (u) => {
    setUser(u);
    setUserName(u?.displayName || null);
    return u;
  };

  const value = {
    user,
    userName,
    loading,
    isOrganizer: !!user && !user.isAnonymous,
    playAs: async (name) => sync(await loginAsPlayer(name)),
    registerOrganizer: async (name, email, password) =>
      sync(await registerOrganizer(name, email, password)),
    loginOrganizer: async (email, password) => sync(await loginOrganizer(email, password)),
    continueWithGoogle: async () => sync(await continueWithGoogle()),
    resetPassword,
    handleLogout: async () => {
      await logout();
      sync(null);
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => useContext(AuthContext);
