import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

// Protege las páginas del organizador: sin cuenta, lleva a ingresar y luego
// vuelve a la página que intentaba abrir.
export const RequireOrganizer = ({ children }) => {
  const { isOrganizer, loading } = useAuth();
  const location = useLocation();

  if (loading) return null;
  if (!isOrganizer) {
    return (
      <Navigate
        to="/organizador/ingresar"
        replace
        state={{ from: location.pathname + location.search }}
      />
    );
  }
  return children;
};
