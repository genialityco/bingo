import { Link, useNavigate } from "react-router-dom";
import { Menu, MenuHandler, MenuList, MenuItem } from "@material-tailwind/react";
import {
  ArrowLeftStartOnRectangleIcon,
  Squares2X2Icon,
  UserCircleIcon,
} from "@heroicons/react/24/solid";
import { BrandLink } from "./Brand";
import { useAuth } from "../context/AuthContext";

// Encabezado según la sesión:
// - Organizador: acceso a "Mis bingos" y cerrar sesión.
// - Jugador invitado: su nombre y cerrar sesión.
// - Sin sesión: botón para que los organizadores ingresen.
export function Header() {
  const navigate = useNavigate();
  const { user, userName, isOrganizer, handleLogout } = useAuth();

  const logout = async () => {
    await handleLogout();
    navigate("/");
  };

  return (
    <header className="sticky top-0 z-40 h-16 border-b border-white/5 bg-ink-950/95 backdrop-blur">
      <div className="mx-auto flex h-full max-w-7xl items-center justify-between px-4">
        <BrandLink />

        <nav className="flex items-center gap-2">
          {isOrganizer && (
            <Link
              to="/organizador"
              className="hidden sm:flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold text-cream hover:text-brand"
            >
              <Squares2X2Icon className="h-4 w-4" />
              Mis bingos
            </Link>
          )}

          {user ? (
            <Menu placement="bottom-end">
              <MenuHandler>
                <button className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-white/10">
                  <div className="text-right leading-tight">
                    <p className="text-sm font-semibold text-white max-w-[10rem] truncate">
                      {userName || "Sin nombre"}
                    </p>
                    <p className="text-xs text-mist">
                      {isOrganizer ? "Organizador" : "Jugador invitado"}
                    </p>
                  </div>
                  <UserCircleIcon className="h-8 w-8 text-brand" />
                </button>
              </MenuHandler>
              <MenuList>
                {isOrganizer && (
                  <MenuItem onClick={() => navigate("/organizador")} className="flex items-center gap-2">
                    <Squares2X2Icon className="h-4 w-4" />
                    Mis bingos
                  </MenuItem>
                )}
                <MenuItem onClick={logout} className="flex items-center gap-2">
                  <ArrowLeftStartOnRectangleIcon className="h-4 w-4" />
                  Cerrar sesión
                </MenuItem>
              </MenuList>
            </Menu>
          ) : (
            <Link
              to="/organizador/ingresar"
              className="k-btn px-4 py-2.5"
            >
              Ingresar
              <span className="hidden sm:inline">&nbsp;como organizador</span>
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
