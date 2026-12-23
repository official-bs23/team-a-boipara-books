import { LABELS, LabelKey, Language } from './labels';

/** Display an API enum in the selected language, with a readable fallback. */
export function labelValue(group: string, value: string, language: Language): string {
  const key = `${group}.${value}` as LabelKey;
  return key in LABELS ? LABELS[key][language] : value.replaceAll('_', ' ');
}
