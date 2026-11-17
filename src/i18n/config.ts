
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

export const SUPPORTED_LANGUAGES = ['en', 'hi', 'mr'] as const;
export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];

const LANGUAGE_STORAGE_KEY = 'language';

export function isSupportedLanguage(value: string | null | undefined): value is SupportedLanguage {
  return SUPPORTED_LANGUAGES.some(language => language === value);
}

/** The language chosen in a previous visit, or English. */
export function getStoredLanguage(): SupportedLanguage {
  try {
    const stored = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    return isSupportedLanguage(stored) ? stored : 'en';
  } catch {
    return 'en';
  }
}

const resources = {
  en: {
    translation: {
      'app.title': 'DomeWatch',
      'app.subtitle': 'Securing the skies, one drone at a time',
      'theme.light': 'Light',
      'theme.dark': 'Dark',
      'language.english': 'English',
      'language.hindi': 'हिंदी',
      'language.marathi': 'मराठी'
    }
  },
  hi: {
    translation: {
      'app.title': 'डोमवॉच',
      'app.subtitle': 'आकाश को सुरक्षित करना, एक ड्रोन एक बार में',
      'theme.light': 'लाइट',
      'theme.dark': 'डार्क',
      'language.english': 'English',
      'language.hindi': 'हिंदी',
      'language.marathi': 'मराठी'
    }
  },
  mr: {
    translation: {
      'app.title': 'डोमवॉच',
      'app.subtitle': 'आकाश सुरक्षित करणे, एक ड्रोन एका वेळी',
      'theme.light': 'लाईट',
      'theme.dark': 'डार्क',
      'language.english': 'English',
      'language.hindi': 'हिंदी',
      'language.marathi': 'मराठी'
    }
  }
};

i18n
  .use(initReactI18next)
  .init({
    resources,
    lng: getStoredLanguage(),
    fallbackLng: 'en',
    interpolation: {
      escapeValue: false
    }
  });

// Remember the user's choice for the next visit.
i18n.on('languageChanged', (language) => {
  if (!isSupportedLanguage(language)) return;
  try {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
  } catch {
    // Storage unavailable; the choice applies to this visit only.
  }
});

export default i18n;
