import type { TenantTheme } from "@/app/types/theme";

export interface SectionProps {
  theme: TenantTheme;
  updateSection: <K extends keyof TenantTheme>(key: K, value: TenantTheme[K]) => void;
}
