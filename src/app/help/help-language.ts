export const HELP_LANGUAGE_COOKIE = 'help-language';
export type HelpLanguage = 'en' | 'fil';

export function saveHelpLanguage(language: HelpLanguage) {
  document.cookie = `${HELP_LANGUAGE_COOKIE}=${language}; Path=/; Max-Age=31536000; SameSite=Lax`;
}
