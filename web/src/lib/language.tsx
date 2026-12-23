import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { LabelKey, LABELS, Language } from './labels';
import { formatNumber } from './format';

const STORED = 'boipara.language';

interface LanguageState {
  language: Language;
  setLanguage(language: Language): void;
  /** The label in the chosen language; `{name}` is replaced by `values.name`. */
  t(key: LabelKey, values?: Record<string, string | number>): string;
}

const LanguageContext = createContext<LanguageState | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>(() => (localStorage.getItem(STORED) === 'bn' ? 'bn' : 'en'));

  useEffect(() => {
    document.documentElement.lang = language;
    localStorage.setItem(STORED, language);
  }, [language]);

  const t = useCallback(
    (key: LabelKey, values: Record<string, string | number> = {}) =>
      LABELS[key][language].replace(/\{(\w+)\}/g, (_match, name: string) => {
        const value = values[name];
        return typeof value === 'number' ? formatNumber(value, language) : (value ?? '');
      }),
    [language],
  );
  const value = useMemo(() => ({ language, setLanguage, t }), [language, t]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageState {
  const state = useContext(LanguageContext);
  if (!state) throw new Error('useLanguage needs LanguageProvider');
  return state;
}
