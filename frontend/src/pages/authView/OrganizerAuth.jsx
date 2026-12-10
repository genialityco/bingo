import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { authErrorMessage } from "../../utils/authErrors";
import { PageShell, FormCard, Field, FormError } from "../../components/PageShell";

// /organizador/registro y /organizador/ingresar.
// Registro corto: nombre, correo y contraseña.
export const OrganizerAuth = ({ mode }) => {
  const isRegister = mode === "register";
  const navigate = useNavigate();
  const location = useLocation();
  const { isOrganizer, registerOrganizer, loginOrganizer, resetPassword } = useAuth();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Vuelve a la página protegida que intentaba abrir, o a su panel.
  const destination = location.state?.from || "/organizador";
  if (isOrganizer && !submitting) return <Navigate to={destination} replace />;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setNotice("");
    if (isRegister && !name.trim()) {
      setError("Escribe tu nombre.");
      return;
    }
    setSubmitting(true);
    try {
      if (isRegister) {
        await registerOrganizer(name.trim(), email.trim(), password);
      } else {
        await loginOrganizer(email.trim(), password);
      }
      navigate(destination, { replace: true });
    } catch (err) {
      setError(authErrorMessage(err));
      setSubmitting(false);
    }
  };

  const handleReset = async () => {
    setError("");
    if (!email.trim()) {
      setError("Escribe tu correo y vuelve a pulsar «¿Olvidaste tu contraseña?».");
      return;
    }
    try {
      await resetPassword(email.trim());
      setNotice("Te enviamos un correo para restablecer tu contraseña.");
    } catch (err) {
      setError(authErrorMessage(err));
    }
  };

  return (
    <PageShell>
      <FormCard
        title={isRegister ? "Crea tu cuenta de organizador" : "Ingresa como organizador"}
        subtitle={
          isRegister
            ? "Con tu cuenta podrás crear, guardar y dirigir tus bingos."
            : "Accede a tus bingos y plantillas."
        }
      >
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {isRegister && (
            <Field
              id="org-name"
              label="Nombre"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
              maxLength={60}
              autoFocus
            />
          )}
          <Field
            id="org-email"
            label="Correo"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
            autoFocus={!isRegister}
          />
          <Field
            id="org-password"
            label="Contraseña"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={isRegister ? "new-password" : "current-password"}
            minLength={6}
            required
          />
          {isRegister && (
            <p className="-mt-2 text-xs text-gray-500">Mínimo 6 caracteres.</p>
          )}
          <FormError>{error}</FormError>
          {notice && (
            <p role="status" className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-700">
              {notice}
            </p>
          )}
          <button
            type="submit"
            disabled={submitting}
            className="rounded-xl bg-indigo-600 px-4 py-3 font-semibold text-white shadow-lg shadow-indigo-600/30 hover:bg-indigo-500 disabled:opacity-60 transition"
          >
            {submitting
              ? "Un momento…"
              : isRegister
                ? "Crear cuenta"
                : "Ingresar"}
          </button>
        </form>

        <div className="mt-5 flex flex-col items-center gap-2 text-sm text-gray-600">
          {isRegister ? (
            <Link to="/organizador/ingresar" state={location.state} className="hover:text-gray-900">
              ¿Ya tienes cuenta? <span className="font-semibold text-indigo-600">Ingresa</span>
            </Link>
          ) : (
            <>
              <button type="button" onClick={handleReset} className="hover:text-gray-900">
                ¿Olvidaste tu contraseña?
              </button>
              <Link to="/organizador/registro" state={location.state} className="hover:text-gray-900">
                ¿No tienes cuenta? <span className="font-semibold text-indigo-600">Créala gratis</span>
              </Link>
            </>
          )}
        </div>
      </FormCard>
    </PageShell>
  );
};
