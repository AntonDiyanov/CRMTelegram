import { ru } from '~/i18n/ru'
import { en } from '~/i18n/en'
import type { Language } from '~/types/crm'

const dictionaries: Record<Language, Record<string, string>> = { ru, en }

export function useI18n() {
  const language = useState<Language>('crm-language', () => 'ru')

  const setLanguage = (next: Language) => {
    language.value = next === 'en' ? 'en' : 'ru'
  }

  const t = (key: string, params?: Record<string, string | number>) => {
    const dict = dictionaries[language.value] ?? ru
    let value = dict[key] ?? (ru as Record<string, string>)[key] ?? key
    if (params) {
      for (const [name, param] of Object.entries(params)) {
        value = value.split(`{${name}}`).join(String(param))
      }
    }
    return value
  }

  const errorText = (code?: string) => {
    const key = `errors.${code || 'unknown'}`
    const label = t(key)
    return label === key ? t('errors.unknown') : label
  }

  return { language, setLanguage, t, errorText }
}
