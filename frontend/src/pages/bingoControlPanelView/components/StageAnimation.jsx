// Fondo animado de la pantalla del anfitrión: balotas translúcidas que suben y los
// anillos de Kinemo girando. Va sobre la imagen de fondo del bingo y detrás de los
// paneles (el contenedor necesita la clase "isolate").
// Solo anima transform (CSS), para no cargar el equipo que comparte la pantalla.

// left y size en % y vmin; duration y delay en segundos. El delay negativo reparte
// las balotas por la pantalla desde el primer momento.
const BALLS = [
  { text: "B", color: "#2563eb", left: 4, size: 15, duration: 38, delay: -6 },
  { text: "7", color: "#F49A32", left: 15, size: 8, duration: 27, delay: -19 },
  { text: "I", color: "#dc2626", left: 24, size: 11, duration: 33, delay: -27 },
  { text: "31", color: "#7c3aed", left: 35, size: 7, duration: 25, delay: -4 },
  { text: "N", color: "#7c3aed", left: 44, size: 17, duration: 42, delay: -17 },
  { text: "62", color: "#ea580c", left: 56, size: 9, duration: 29, delay: -24 },
  { text: "G", color: "#16a34a", left: 65, size: 13, duration: 36, delay: -11 },
  { text: "18", color: "#dc2626", left: 76, size: 7, duration: 24, delay: -15 },
  { text: "O", color: "#ea580c", left: 84, size: 16, duration: 40, delay: -32 },
  { text: "54", color: "#16a34a", left: 94, size: 9, duration: 30, delay: -8 },
];

// Anillos abiertos como los del isotipo, en dos esquinas.
const RINGS = [
  { className: "-right-[35vmin] -top-[35vmin] h-[90vmin] w-[90vmin]", duration: 70 },
  { className: "-bottom-[40vmin] -left-[40vmin] h-[100vmin] w-[100vmin]", duration: 95 },
];

export const StageAnimation = () => (
  <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
    {RINGS.map(({ className, duration }) => (
      <svg
        key={className}
        viewBox="0 0 200 200"
        fill="none"
        strokeLinecap="round"
        className={`absolute animate-spin opacity-25 motion-reduce:animate-none ${className}`}
        style={{ animationDuration: `${duration}s` }}
      >
        <circle cx="100" cy="100" r="96" stroke="#F49A32" strokeWidth="1.5" strokeDasharray="460 144" />
        <circle cx="100" cy="100" r="78" stroke="#F0EDE5" strokeWidth="0.6" strokeDasharray="300 190" />
        <circle cx="100" cy="100" r="60" stroke="#F49A32" strokeWidth="3" strokeDasharray="290 87" />
      </svg>
    ))}

    {BALLS.map(({ text, color, left, size, duration, delay }) => (
      <span
        key={text}
        className="absolute top-full flex animate-stage-rise items-center justify-center rounded-full opacity-30 motion-reduce:hidden"
        style={{
          left: `${left}%`,
          width: `${size}vmin`,
          height: `${size}vmin`,
          marginLeft: `${-size / 2}vmin`,
          background: `radial-gradient(circle at 32% 26%, rgba(255,255,255,.8), transparent 26%), ${color}`,
          animationDuration: `${duration}s`,
          animationDelay: `${delay}s`,
        }}
      >
        <span
          className="flex h-[56%] w-[56%] items-center justify-center rounded-full bg-cream font-display font-extrabold text-ink-950"
          style={{ fontSize: `${size * 0.22}vmin` }}
        >
          {text}
        </span>
      </span>
    ))}
  </div>
);
