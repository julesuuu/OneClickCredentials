import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';

const faqs = [
  {
    question: 'How long does it take to process my request?',
    answer: 'Standard processing takes 5–7 business days.',
  },
  {
    question: 'Can I request multiple documents at once?',
    answer: 'Yes! You can request up to ten documents in a single transaction.',
  },
  {
    question: 'What payment methods are accepted?',
    answer: 'We accept online payments via Xendit (GCash, Maya, or QR Ph) or cash on pickup.',
  },
  {
    question: 'How will I know when my documents are ready?',
    answer:
      'You will receive email notifications, and you can track the status in your dashboard anytime.',
  },
  {
    question: 'Can I cancel or modify my request?',
    answer:
      'Yes, you can cancel requests before they are processed. Contact support for modifications after submission.',
  },
];

export function FAQSection() {
  return (
    <section id="faq" className="py-14 lg:py-20" aria-labelledby="faq-heading">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid gap-8 lg:grid-cols-[1fr_1.65fr] lg:items-start lg:gap-16">
          <div>
            <h2
              id="faq-heading"
              className="mb-4 text-3xl font-semibold tracking-tight text-balance sm:text-4xl"
            >
              Frequently asked questions
            </h2>
            <p className="text-base leading-[1.5] text-muted-foreground">
              Common questions about processing times, payments, and pickup scheduling.
            </p>
          </div>
          <div className="border-y border-border">
            <Accordion type="single" collapsible>
              {faqs.map((faq, index) => (
                <AccordionItem key={index} value={`item-${index}`}>
                  <AccordionTrigger className="py-5 text-base font-medium hover:text-primary-text hover:no-underline">
                    {faq.question}
                  </AccordionTrigger>
                  <AccordionContent className="pb-[13px] text-sm leading-relaxed text-muted-foreground">
                    {faq.answer}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </div>
      </div>
    </section>
  );
}
