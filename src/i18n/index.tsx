import { createContext, useContext } from 'react';
import { en, type Dict } from './en';
import { zh } from './zh';

export type Lang = 'en' | 'zh';
export type { Dict };

export const dicts: Record<Lang, Dict> = { en, zh };

export const LangContext = createContext<Lang>('en');

export function useLang(): Lang {
  return useContext(LangContext);
}

export function useT(): { t: Dict; lang: Lang } {
  const lang = useContext(LangContext);
  return { t: dicts[lang], lang };
}
