import { useCallback, useEffect, useRef, useState } from "react";

// Ancho del cartón para que quepa completo (ancho y alto) en el área visible.
// El alto del cartón crece casi en proporción al ancho (casillas cuadradas,
// banner y pie con su propia proporción), así que se corrige midiendo:
// ancho = min(ancho del área, ancho actual × alto del área / alto actual).
// Converge en uno o dos pasos y se vuelve a calcular al cargar imágenes o rotar.
export const useFitWidth = (areaRef, contentRef, { max = 680, ready = true } = {}) => {
  const [width, setWidth] = useState(null);

  useEffect(() => {
    const area = areaRef.current;
    const content = contentRef.current;
    if (!ready || !area || !content) return;
    let frame;
    const fit = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const aw = area.clientWidth;
        const ah = area.clientHeight;
        const cw = content.offsetWidth;
        const ch = content.offsetHeight;
        if (!aw || !ah || !cw || !ch) return;
        const next = Math.floor(Math.min(aw, (cw * ah) / ch, max));
        setWidth((w) => (w == null || Math.abs(w - next) > 1 ? next : w));
      });
    };
    const observer = new ResizeObserver(fit);
    observer.observe(area);
    observer.observe(content);
    fit();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [areaRef, contentRef, max, ready]);

  return width;
};

export const useIsMobile = (query = "(max-width: 1023px)") => {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const onChange = () => setMatches(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [query]);
  return matches;
};

// Pantalla completa. "active" también oculta la barra de la app aunque el
// navegador no permita la API (Safari en iPhone): la vista ocupa toda la ventana.
export const useFullscreen = () => {
  const [active, setActive] = useState(false);
  const usingApiRef = useRef(false);

  useEffect(() => {
    const onChange = () => {
      // Salió con Esc o con el gesto del sistema.
      if (!document.fullscreenElement && usingApiRef.current) {
        usingApiRef.current = false;
        setActive(false);
      }
    };
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const toggle = useCallback(async () => {
    if (active) {
      setActive(false);
      if (document.fullscreenElement) {
        usingApiRef.current = false;
        await document.exitFullscreen().catch(() => {});
      }
      return;
    }
    setActive(true);
    const el = document.documentElement;
    if (el.requestFullscreen) {
      try {
        await el.requestFullscreen({ navigationUI: "hide" });
        usingApiRef.current = true;
      } catch {
        // Sin permiso: queda el modo que solo oculta la barra de la app.
      }
    }
  }, [active]);

  return { active, toggle };
};
