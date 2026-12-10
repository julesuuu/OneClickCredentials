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
    <section className="w-full border-b border-border/70 bg-muted/30 py-16 md:py-20">
      <div className="container mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:items-start">
          <div className="space-y-2">
            <p className="font-mono text-xs font-medium tracking-wider uppercase text-primary-text">
              FAQ
            </p>
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Frequently asked questions
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
              Common questions about processing times, payments, and pickup
              scheduling.
            </p>
          </div>
          <div className="rounded-xl border border-border/80 bg-card px-5 py-1">
            <Accordion type="single" collapsible>
              {faqs.map((faq, index) => (
                <AccordionItem key={index} value={`item-${index}`}>
                  <AccordionTrigger className="py-4 text-left text-sm font-medium sm:text-base">
                    {faq.question}
                  </AccordionTrigger>
                  <AccordionContent className="text-sm leading-relaxed text-muted-foreground">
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
