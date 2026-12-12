'use client';

import {
  Bell,
  CalendarCheck,
  CreditCard,
  FilePlus2,
  KeyRound,
  ListChecks,
  LogIn,
  LifeBuoy,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useState } from 'react';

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
    hint: 'Tap a topic to see the steps and pictures.',
    step: 'Step',
    guides: english,
  },
  fil: {
    label: 'Filipino',
    selector: 'Wika ng gabay',
    heading: 'Paano ka namin matutulungan?',
    hint: 'Pumili ng paksa para makita ang mga hakbang at larawan.',
    step: 'Hakbang',
    guides: filipino,
  },
};

const icons: Record<HelpGuideId, LucideIcon> = {
  'sign-in': LogIn,
  otp: KeyRound,
  request: FilePlus2,
  payment: CreditCard,
  tracking: ListChecks,
  notifications: Bell,
  pickup: CalendarCheck,
  troubleshooting: LifeBuoy,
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
      <h1 className="text-balance text-3xl font-semibold tracking-tight sm:text-4xl">
        {copy.heading}
      </h1>
      <div className="mt-3 flex flex-wrap-reverse items-center justify-between gap-3">
        <p className="text-muted-foreground">{copy.hint}</p>
        <div
          role="group"
          aria-label={copy.selector}
          className="inline-flex rounded-xl bg-muted p-1"
        >
          {(['en', 'fil'] as const).map((code) => (
            <Button
              key={code}
              type="button"
              variant="ghost"
              lang={code}
              aria-pressed={language === code}
              onClick={() => selectLanguage(code)}
              className="min-h-11 flex-1 px-4 text-muted-foreground aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-sm sm:min-h-9"
            >
              {languages[code].label}
            </Button>
          ))}
        </div>
      </div>
      <Accordion
        type="multiple"
        value={openGuides}
        onValueChange={setOpenGuides}
        className="mt-5 border-y"
      >
        {copy.guides.map(({ id, title, steps }) => {
          const Icon = icons[id];
          return (
            <AccordionItem
              key={id}
              id={id}
              value={id}
              className="scroll-mt-20"
            >
              <AccordionTrigger className="min-h-14 items-center gap-3 py-4 text-base font-semibold data-[state=open]:text-primary-text">
                <Icon aria-hidden className="size-5 shrink-0 text-primary-text" />
                <span className="flex-1">{title}</span>
              </AccordionTrigger>
              <AccordionContent>
                <ol role="list" className="space-y-6 pb-3 pt-2 text-base">
                  {steps.map(({ instruction, visual, note }, index) => (
                    <li key={instruction} className="space-y-3 sm:pl-8">
                      <p className="flex items-start gap-2 font-medium sm:-ml-8">
                        <span className="grid size-6 shrink-0 place-items-center rounded-full bg-muted text-sm font-semibold">
                          <span>
                            <span className="sr-only">{copy.step} </span>
                            {index + 1}
                          </span>
                        </span>
                        {instruction}
                      </p>
                      {note && <p className="text-muted-foreground">{note}</p>}
                      {visual && <GuideVisual visual={visual} />}
                    </li>
                  ))}
                </ol>
              </AccordionContent>
            </AccordionItem>
          );
        })}
      </Accordion>
    </div>
  );
}
