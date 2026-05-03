import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { getLocales } from 'expo-localization';

import en from '../locales/en.json';
import cs from '../locales/cs.json';

const deviceLocale = getLocales()[0]?.languageCode ?? 'en';
const supportedLangs = ['en', 'cs'];

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    cs: { translation: cs },
  },
  lng: supportedLangs.includes(deviceLocale) ? deviceLocale : 'en',
  fallbackLng: 'en',
  interpolation: {
    escapeValue: false,
  },
});

export default i18n;
