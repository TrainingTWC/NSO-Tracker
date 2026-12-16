import { Moon, Sun } from "lucide-react";
import { useTheme } from "../../lib/theme-context";
import { IconButton } from "./IconButton";

export function ThemeToggle() {
  const { theme, toggle } = useTheme();
  const isDark = theme === "dark";
  return (
    <IconButton
      icon={isDark ? Sun : Moon}
      label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      onClick={toggle}
    />
  );
}
