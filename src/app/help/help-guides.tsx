import { cookies } from 'next/headers';

import type { HelpGuideId } from './guide-data';
import { HelpContent } from './help-content';
import { HELP_LANGUAGE_COOKIE } from './help-language';

export async function HelpGuides({
  initialGuide,
}: {
  initialGuide?: HelpGuideId;
}) {
  const language = (await cookies()).get(HELP_LANGUAGE_COOKIE)?.value;
  return (
    <HelpContent
      initialLanguage={language === 'fil' ? 'fil' : 'en'}
      initialGuide={initialGuide}
    />
  );
}
