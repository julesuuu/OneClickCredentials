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

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';

import { GuideVisual } from './guide-visual';
import { guides } from './guides.en';

const icons: Record<string, LucideIcon> = {
  'sign-in': LogIn,
  otp: KeyRound,
  request: FilePlus2,
  payment: CreditCard,
  tracking: ListChecks,
  notifications: Bell,
  pickup: CalendarCheck,
  troubleshooting: LifeBuoy,
};

export function HelpContent(): React.JSX.Element {
  return (
    <div className="mx-auto max-w-2xl [overflow-wrap:anywhere]">
      <h1 className="text-balance text-3xl font-semibold tracking-tight sm:text-4xl">
        What do you need help with?
      </h1>
      <p className="mt-3 text-muted-foreground">Tap a topic to see the steps and pictures.</p>
      <Accordion type="multiple" className="mt-6 border-y">
        {guides.map(({ id, title, steps }) => {
          const Icon = icons[id];
          return (
            <AccordionItem key={id} value={id} className="scroll-mt-20">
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
                            <span className="sr-only">Step </span>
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
