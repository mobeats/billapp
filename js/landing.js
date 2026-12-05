const translations = {
  en: { eyebrow: '100% FREE', headline1: 'Create invoices online', headline2: 'Simple. Fast. Modern.', copy: 'Create professional invoices in just a few minutes.', cta: 'Log in' },
  de: { eyebrow: '100% KOSTENLOS', headline1: 'Rechnungen online erstellen.', headline2: 'Einfach. Schnell. Modern.', copy: 'Erstelle professionelle Rechnungen in wenigen Minuten.', cta: 'Jetzt anmelden' },
  pl: { eyebrow: '100% ZA DARMO', headline1: 'Twórz faktury online', headline2: 'Prosto. Szybko. Nowocześnie.', copy: 'Twórz profesjonalne faktury w kilka minut.', cta: 'Zaloguj się' },
};
const language = (navigator.language || 'de').slice(0, 2).toLowerCase();
const copy = translations[language] || translations.en;
document.documentElement.lang = translations[language] ? language : 'en';
for (const [key, value] of Object.entries(copy)) {
  const element = document.querySelector(`[data-copy="${key}"]`);
  if (element) element.textContent = value;
}
