'use client';

import { Fragment, useEffect, useState } from 'react';

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';

import type { HelpGuideId } from './guide-data';
import { GuideVisual } from './guide-visual';
import { guides as english } from './guides.en';
import { guides as filipino } from './guides.fil';
import { saveHelpLanguage, type HelpLanguage } from './help-language';

const languages = {
  en: {
    label: 'English',
    selector: 'Help language',
    heading: 'What do you need help with?',
    guides: english,
  },
  fil: {
    label: 'Filipino',
    selector: 'Wika ng gabay',
    heading: 'Paano ka namin matutulungan?',
    guides: filipino,
  },
};

export function HelpContent({
  initialLanguage,
  initialGuide,
}: {
  initialLanguage: HelpLanguage;
  initialGuide?: HelpGuideId;
}) {
  const [language, setLanguage] = useState(initialLanguage);
  const [openGuides, setOpenGuides] = useState<string[]>(
    initialGuide ? [initialGuide] : [],
  );
  const copy = languages[language];

  useEffect(() => {
    if (initialGuide) {
      document
        .getElementById(initialGuide)
        ?.scrollIntoView({ block: 'start' });
    }
  }, [initialGuide]);

  function selectLanguage(next: HelpLanguage) {
    setLanguage(next);
    saveHelpLanguage(next);
  }

  return (
    <div lang={language} className="mx-auto max-w-2xl [overflow-wrap:anywhere]">
      <div className="flex flex-wrap items-baseline justify-between gap-2 gap-x-5">
        <h1 className="text-balance text-[clamp(1.5rem,3.5vw,2rem)] leading-[1.2] font-semibold tracking-[-0.025em]">
          {copy.heading}
        </h1>
        <div
          role="group"
          aria-label={copy.selector}
          className="inline-flex items-center gap-0.5"
        >
          {(['en', 'fil'] as const).map((code, index) => (
            <Fragment key={code}>
              {index > 0 && (
                <span aria-hidden="true" className="text-muted-foreground">
                  ·
                </span>
              )}
              <Button
                type="button"
                variant="ghost"
                lang={code}
                aria-pressed={language === code}
                onClick={() => selectLanguage(code)}
                className="min-h-11 px-2.5 text-muted-foreground shadow-none hover:bg-transparent hover:text-foreground aria-pressed:font-semibold aria-pressed:text-foreground aria-pressed:underline aria-pressed:underline-offset-4 sm:min-h-9"
              >
                {languages[code].label}
              </Button>
            </Fragment>
          ))}
        </div>
      </div>
      <Accordion
        type="multiple"
        value={openGuides}
        onValueChange={setOpenGuides}
        className="mt-5"
      >
        {copy.guides.map(({ id, title, steps }) => (
          <AccordionItem
            key={id}
            id={id}
            value={id}
            className="scroll-mt-20 border-t last:border-b"
          >
            <AccordionTrigger className="min-h-12 items-center gap-3 py-3 text-base font-semibold hover:text-primary-text hover:no-underline data-[state=open]:text-primary-text">
              <span className="flex-1">{title}</span>
            </AccordionTrigger>
            <AccordionContent>
              <ol role="list" className="flex flex-col gap-3.5 pt-0.5 pb-3 text-base">
                {steps.map(({ instruction, visual, note }, index) => (
                  <li key={instruction}>
                    <p className="font-medium">
                      <span className="mr-2 font-mono text-sm text-muted-foreground tabular-nums">
                        {index + 1}.
                      </span>
                      {instruction}
                    </p>
                    {note && (
                      <p className="mt-1.5 leading-[1.55] text-muted-foreground">
                        {note}
                      </p>
                    )}
                    {visual && (
                      <div className="mt-3">
                        <GuideVisual visual={visual} />
                      </div>
                    )}
                  </li>
                ))}
              </ol>
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </div>
  );
}
