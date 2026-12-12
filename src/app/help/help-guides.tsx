import { cookies } from 'next/headers';

import { HelpContent } from './help-content';
import { HELP_LANGUAGE_COOKIE } from './help-language';

export async function HelpGuides() {
  const language = (await cookies()).get(HELP_LANGUAGE_COOKIE)?.value;
  return <HelpContent initialLanguage={language === 'fil' ? 'fil' : 'en'} />;
}
