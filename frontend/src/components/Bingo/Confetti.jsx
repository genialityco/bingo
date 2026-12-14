import { useEffect, useRef } from "react";
import { useReducedMotion } from "framer-motion";

const BURST_EVERY_MS = 1500;
const MAX_PIECES = 260;

// Confeti en un solo <canvas>: cañonazos desde las esquinas y lluvia suave.
// Con "reducir movimiento" activado no se dibuja nada.
export const Confetti = ({ colors }) => {
  const ref = useRef(null);
  const reduceMotion = useReducedMotion();
  const palette = colors.join(",");

  useEffect(() => {
    if (reduceMotion) return;
    const canvas = ref.current;
    const ctx = canvas.getContext("2d");
    const tones = palette.split(",");
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w = 0;
    let h = 0;
    const resize = () => {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    let pieces = [];
    const rand = (a, b) => a + Math.random() * (b - a);
    const add = (x, y, vx, vy) => {
      if (pieces.length >= MAX_PIECES) return;
      pieces.push({
        x,
        y,
        vx,
        vy,
        size: rand(7, 14),
        angle: rand(0, Math.PI * 2),
        spin: rand(-0.2, 0.2),
        flip: rand(0, Math.PI * 2),
        color: tones[Math.floor(Math.random() * tones.length)],
        round: Math.random() < 0.25,
      });
    };
    // La fuerza depende del alto, para que llegue arriba en celular y en proyector.
    const burst = () => {
      const power = Math.sqrt(h) * 0.75;
      for (let i = 0; i < 55; i++) {
        add(0, h, rand(0.2, 0.7) * power, -rand(0.6, 1.15) * power);
        add(w, h, -rand(0.2, 0.7) * power, -rand(0.6, 1.15) * power);
      }
    };

    let frame;
    let last = performance.now();
    let sinceBurst = BURST_EVERY_MS;
    let bursts = 0;
    const tick = (now) => {
      const ms = Math.min(now - last, 50);
      const dt = ms / 16.7;
      last = now;
      sinceBurst += ms;
      if (bursts < 3 && sinceBurst >= BURST_EVERY_MS) {
        burst();
        bursts++;
        sinceBurst = 0;
      }
      if (Math.random() < 0.3 * dt) add(rand(0, w), -12, rand(-0.6, 0.6), rand(1.5, 3));

      ctx.clearRect(0, 0, w, h);
      pieces = pieces.filter((p) => p.y < h + 30);
      for (const p of pieces) {
        p.vx *= 0.985 ** dt;
        p.vy = Math.min(p.vy + 0.28 * dt, 4.2);
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.angle += p.spin * dt;
        p.flip += 0.14 * dt;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.scale(1, Math.cos(p.flip));
        ctx.fillStyle = p.color;
        if (p.round) {
          ctx.beginPath();
          ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66);
        }
        ctx.restore();
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
    };
  }, [palette, reduceMotion]);

  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" />;
};
