import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { LabelKey, LABELS, Language } from './labels';

const STORED = 'boipara.language';

interface LanguageState {
  language: Language;
  setLanguage(language: Language): void;
  /** The label in the chosen language; `{name}` is replaced by `values.name`. */
  t(key: LabelKey, values?: Record<string, string>): string;
}

const LanguageContext = createContext<LanguageState | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>(() => (localStorage.getItem(STORED) === 'bn' ? 'bn' : 'en'));

  useEffect(() => {
    document.documentElement.lang = language;
    localStorage.setItem(STORED, language);
  }, [language]);

  const t = useCallback(
    (key: LabelKey, values: Record<string, string> = {}) =>
      LABELS[key][language].replace(/\{(\w+)\}/g, (_match, name: string) => values[name] ?? ''),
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
