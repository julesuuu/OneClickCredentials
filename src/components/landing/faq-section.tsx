import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

const faqs = [
  {
    question: "How long does it take to process my request?",
    answer: "Standard processing takes 5–7 business days.",
  },
  {
    question: "Can I request multiple documents at once?",
    answer: "Yes! You can request up to ten documents in a single transaction.",
  },
  {
    question: "What payment methods are accepted?",
    answer:
      "We accept online payments via Xendit (GCash, Maya, or QR Ph) or cash on pickup.",
  },
  {
    question: "How will I know when my documents are ready?",
    answer:
      "You will receive email notifications, and you can track the status in your dashboard anytime.",
  },
  {
    question: "Can I cancel or modify my request?",
    answer:
      "Yes, you can cancel requests before they are processed. Contact support for modifications after submission.",
  },
];

export function FAQSection() {
  return (
    <section
      className="w-full border-b border-border/70 bg-muted/30 pt-14 pb-16"
      aria-labelledby="faq-heading"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid gap-9 lg:grid-cols-[0.85fr_1.15fr] lg:items-start lg:gap-11">
          <div>
            <h2
              id="faq-heading"
              className="mb-2.5 text-[clamp(1.75rem,4vw,2rem)] leading-[1.11] font-bold tracking-[-0.025em] text-balance"
            >
              Frequently asked questions
            </h2>
            <p className="text-base leading-[1.5] text-muted-foreground">
              Common questions about processing times, payments, and pickup
              scheduling.
            </p>
          </div>
          <div className="border-y border-border">
            <Accordion type="single" collapsible>
              {faqs.map((faq, index) => (
                <AccordionItem key={index} value={`item-${index}`}>
                  <AccordionTrigger className="py-3 text-[0.9375rem] font-medium hover:text-primary-text hover:no-underline">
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
