// Ajustes de material-tailwind (diálogos y menús) a la identidad de Kinemo.
const ITEM_BG = "hover:bg-white/10 focus:bg-white/10 active:bg-white/10";
const ITEM_COLOR = "hover:text-white focus:text-white active:text-white";

export const kinemoTheme = {
  dialog: {
    styles: {
      base: {
        backdrop: { backgroundColor: "bg-ink-950", backgroundOpacity: "bg-opacity-80" },
        container: {
          bg: "bg-ink-800",
          color: "text-cream",
          fontWeight: "font-normal",
          boxShadow: "shadow-2xl ring-1 ring-ink-600",
        },
      },
    },
  },
  dialogHeader: { styles: { base: { color: "text-white", fontFamily: "font-display" } } },
  dialogBody: { styles: { base: { initial: { color: "text-cream", fontWeight: "font-normal" } } } },
  menu: {
    styles: {
      base: {
        menu: {
          bg: "bg-ink-800",
          border: "border border-ink-600",
          color: "text-cream",
          boxShadow: "shadow-xl shadow-black/40",
        },
        item: { initial: { bg: ITEM_BG, color: ITEM_COLOR } },
      },
    },
  },
};
