import { matchPath, useLocation } from "react-router-dom";
import { Header } from "./Header";
import { UpdateNotice } from "./UpdateNotice";

// Pantallas sin el encabezado de la app (p. ej. la del anfitrión, que se comparte en llamadas).
const NO_HEADER = ["/organizador/bingos/:bingoId/jugar"];

export const Layout = ({ children }) => {
  const { pathname } = useLocation();
  const hideHeader = NO_HEADER.some((path) => matchPath(path, pathname));
  return (
    <div className="min-w-full">
      {!hideHeader && <Header />}
      <main>{children}</main>
      <UpdateNotice />
    </div>
  );
};
