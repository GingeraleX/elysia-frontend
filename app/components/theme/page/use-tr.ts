import { useLocalization } from "@/app/components/contexts/localization-context";

export function useTr() {
  const { t } = useLocalization();
  return (key: string, fallback: string) => {
    const v = t(key);
    return v === key ? fallback : v;
  };
}
