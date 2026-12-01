import translations from './translations.json';
import helpTranslations from './help.json';

export const SUPPORTED_LANGUAGES = [
  { code: 'es', name: 'Español' },
  { code: 'en', name: 'English' },
  { code: 'fr', name: 'Français' },
  { code: 'pt', name: 'Português' },
  { code: 'it', name: 'Italiano' }
];

export function getInitialLanguage() {
  try {
    const savedLanguage = window.localStorage.getItem('geoturismo.language');
    return translations[savedLanguage] ? savedLanguage : 'es';
  } catch {
    return 'es';
  }
}

export function translate(language, key) {
  const read = (locale) => key.split('.').reduce((value, part) => value?.[part], translations[locale]);
  const localizedValue = read(language);
  if (localizedValue !== undefined) return localizedValue;
  const spanishValue = read('es');
  return spanishValue !== undefined ? spanishValue : key;
}

export function getHelpContent(language) {
  return helpTranslations[language] || helpTranslations.es;
}

export function saveLanguage(language) {
  if (!translations[language]) return;
  try {
    window.localStorage.setItem('geoturismo.language', language);
  } catch {
    // The active choice still works for this session when storage is unavailable.
  }
}
