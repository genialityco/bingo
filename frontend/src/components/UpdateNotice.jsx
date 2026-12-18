import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowPathIcon, XMarkIcon } from "@heroicons/react/24/outline";

// Cada despliegue cambia el nombre del script principal (assets/index-<hash>.js).
// Una pestaña abierta desde antes sigue con el código viejo hasta recargar: se revisa
// index.html de vez en cuando y al volver a la pestaña, y se avisa sin recargar sola
// (recargar a mitad de una partida la interrumpiría).
const CHECK_EVERY_MS = 3 * 60 * 1000;
const SCRIPT_RE = /\/assets\/index-[\w-]+\.js/;

const loadedScript = () => {
  const src = [...document.querySelectorAll("script[type='module'][src]")]
    .map((s) => s.getAttribute("src"))
    .find((src) => SCRIPT_RE.test(src));
  return src?.match(SCRIPT_RE)[0] || null;
};

export const UpdateNotice = () => {
  const [newVersion, setNewVersion] = useState(null);
  const [dismissed, setDismissed] = useState(null);

  useEffect(() => {
    const current = loadedScript();
    // En desarrollo no hay script con hash: nada que revisar.
    if (!current) return;
    let stopped = false;

    const check = async () => {
      if (stopped || document.visibilityState === "hidden") return;
      try {
        const res = await fetch(`/index.html?v=${Date.now()}`, { cache: "no-store" });
        if (!res.ok) return;
        const latest = (await res.text()).match(SCRIPT_RE)?.[0];
        if (!stopped && latest && latest !== current) setNewVersion(latest);
      } catch {
        // Sin conexión: se revisa en la próxima vuelta.
      }
    };

    const timer = setInterval(check, CHECK_EVERY_MS);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("focus", check);
    return () => {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("focus", check);
    };
  }, []);

  const show = newVersion && newVersion !== dismissed;

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          role="status"
          className="fixed inset-x-0 top-3 z-[100] flex justify-center px-3"
          initial={{ opacity: 0, y: -30 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -30 }}
        >
          <div className="flex max-w-md items-center gap-3 rounded-2xl bg-ink-900/95 py-2 pl-4 pr-2 text-sm text-white shadow-2xl ring-1 ring-brand/50 backdrop-blur-md">
            <p className="min-w-0 flex-1 leading-snug">
              <span className="font-semibold">Hay una versión nueva.</span>{" "}
              <span className="text-white/70">Recarga para usarla.</span>
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="k-btn shrink-0 gap-1.5 px-3 py-2"
            >
              <ArrowPathIcon className="h-4 w-4" />
              Recargar
            </button>
            <button
              type="button"
              onClick={() => setDismissed(newVersion)}
              aria-label="Cerrar aviso"
              title="Ahora no"
              className="shrink-0 rounded-lg p-1.5 text-white/60 hover:bg-white/10 hover:text-white"
            >
              <XMarkIcon className="h-5 w-5" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
