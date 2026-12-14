import { useEffect } from "react";
import { createPortal } from "react-dom";
import { QRCodeSVG } from "qrcode.react";
import { XMarkIcon } from "@heroicons/react/24/outline";

// QR para entrar a la sala. Se genera en el navegador (no se envía a terceros),
// siempre oscuro sobre blanco y con margen, para que las cámaras lo lean.
export const JoinQr = ({ url, size }) => (
  <QRCodeSVG value={url} size={size} marginSize={3} level="M" title="Código QR para entrar a la sala" className="block" />
);

// QR a pantalla completa, para escanearlo desde lejos o en la videollamada.
export const JoinQrScreen = ({ url, code, host, onClose }) => {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Entrar a la sala"
      onClick={onClose}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-6 overflow-y-auto bg-[#0a0e1f]/95 p-6 text-center text-white lg:flex-row lg:gap-16"
    >
      <button
        type="button"
        autoFocus
        onClick={onClose}
        aria-label="Cerrar"
        className="absolute right-5 top-5 rounded-xl p-2 text-white/70 hover:bg-white/10 hover:text-white"
      >
        <XMarkIcon className="h-8 w-8" />
      </button>
      <div className="shrink-0 overflow-hidden rounded-3xl" onClick={(e) => e.stopPropagation()}>
        <JoinQr
          url={url}
          size={Math.round(
            Math.min(window.innerHeight * 0.75, window.innerWidth * (window.innerWidth >= 1024 ? 0.45 : 0.8), 720)
          )}
        />
      </div>
      <div>
        <p className="text-3xl font-black sm:text-4xl">Escanea y juega</p>
        <p className="mt-6 text-lg text-white/60">o entra en</p>
        <p className="text-2xl font-bold sm:text-3xl">{host}/jugar</p>
        <p className="mt-4 text-lg text-white/60">con el código</p>
        <p className="font-mono text-5xl font-black tracking-[0.15em] text-amber-300 sm:text-7xl">{code}</p>
      </div>
    </div>,
    document.body
  );
};
