import { Link, useNavigate } from "react-router-dom";
import { Menu, MenuHandler, MenuList, MenuItem } from "@material-tailwind/react";
import {
  ArrowLeftStartOnRectangleIcon,
  Squares2X2Icon,
  UserCircleIcon,
} from "@heroicons/react/24/solid";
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
    <header className="sticky top-0 z-40 h-16 bg-white/95 backdrop-blur border-b border-gray-200 shadow-sm">
      <div className="mx-auto flex h-full max-w-7xl items-center justify-between px-4">
        <Link to="/" className="text-lg font-bold text-gray-900 hover:text-indigo-600">
          Bingo <span className="font-normal text-gray-500 text-sm">· Powered by Magnetic</span>
        </Link>

        <nav className="flex items-center gap-2">
          {isOrganizer && (
            <Link
              to="/organizador"
              className="hidden sm:flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-100"
            >
              <Squares2X2Icon className="h-4 w-4" />
              Mis bingos
            </Link>
          )}

          {user ? (
            <Menu placement="bottom-end">
              <MenuHandler>
                <button className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-gray-100">
                  <div className="text-right leading-tight">
                    <p className="text-sm font-semibold text-gray-900 max-w-[10rem] truncate">
                      {userName || "Sin nombre"}
                    </p>
                    <p className="text-xs text-gray-500">
                      {isOrganizer ? "Organizador" : "Jugador invitado"}
                    </p>
                  </div>
                  <UserCircleIcon className="h-8 w-8 text-gray-400" />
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
              className="rounded-lg px-3 py-2 text-sm font-semibold text-indigo-600 hover:bg-indigo-50"
            >
              Ingresar como organizador
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
