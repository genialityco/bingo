import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { authErrorMessage, isAuthCancelled } from "../../utils/authErrors";
import { PageShell, FormCard, Field, FormError } from "../../components/PageShell";

const GoogleLogo = () => (
  <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden="true">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
);

// /organizador/registro y /organizador/ingresar.
// Con Google, o con correo y contraseña (registro corto: nombre, correo y contraseña).
export const OrganizerAuth = ({ mode }) => {
  const isRegister = mode === "register";
  const navigate = useNavigate();
  const location = useLocation();
  const { isOrganizer, registerOrganizer, loginOrganizer, continueWithGoogle, resetPassword } = useAuth();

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

  const handleGoogle = async () => {
    setError("");
    setNotice("");
    setSubmitting(true);
    try {
      await continueWithGoogle();
      navigate(destination, { replace: true });
    } catch (err) {
      if (!isAuthCancelled(err)) setError(authErrorMessage(err));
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
        <button
          type="button"
          onClick={handleGoogle}
          disabled={submitting}
          className="flex w-full items-center justify-center gap-3 rounded-xl border border-gray-300 bg-white px-4 py-3 font-semibold text-gray-700 transition hover:bg-gray-50 disabled:opacity-60"
        >
          <GoogleLogo />
          {isRegister ? "Registrarme con Google" : "Ingresar con Google"}
        </button>
        <div className="my-5 flex items-center gap-3 text-sm text-gray-500">
          <span className="h-px flex-1 bg-gray-200" />
          o con tu correo
          <span className="h-px flex-1 bg-gray-200" />
        </div>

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
