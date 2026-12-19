import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";

const THEME_ORDER = ["system", "light", "dark"];
const THEME_LABELS = {
  system: "system",
  light: "light",
  dark: "dark",
};
const THEME_ICONS = {
  system: Monitor,
  light: Sun,
  dark: Moon,
};

const normalizeTheme = (theme) =>
  THEME_ORDER.includes(theme) ? theme : "system";

const ThemeToggle = ({ inverted = false, className = "" }) => {
  const { theme, setTheme } = useTheme();
  const currentTheme = normalizeTheme(theme);
  const nextTheme =
    THEME_ORDER[(THEME_ORDER.indexOf(currentTheme) + 1) % THEME_ORDER.length];
  const Icon = THEME_ICONS[currentTheme];
  const colorClasses = inverted
    ? "text-gray-300 hover:text-white focus-visible:ring-white"
    : "text-slate-700 hover:text-black focus-visible:ring-ring";

  return (
    <button
      type="button"
      onClick={() => setTheme(nextTheme)}
      aria-label={`Switch to ${THEME_LABELS[nextTheme]} theme`}
      title={`Theme: ${THEME_LABELS[currentTheme]} (switch to ${THEME_LABELS[nextTheme]})`}
      className={`inline-flex h-8 w-8 items-center justify-center rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-background ${colorClasses} ${className}`}
    >
      <Icon aria-hidden="true" className="h-5 w-5" />
    </button>
  );
};

export default ThemeToggle;
