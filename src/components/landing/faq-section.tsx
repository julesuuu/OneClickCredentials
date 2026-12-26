import Link from "next/link";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

const faqs = [
  {
    question: "How long does it take to process my request?",
    answer:
      "Processing time varies by document and registrar workload. Check your request status before visiting.",
  },
  {
    question: "Can I request multiple documents at once?",
    answer: "Yes. You can select multiple available documents under one request reference.",
  },
  {
    question: "What payment methods are accepted?",
    answer:
      "Pay online via GCash, Maya, or QR Ph through Xendit, or choose cash at pickup. Cash remains due until staff confirm receipt.",
  },
  {
    question: "Does a booked pickup mean my documents are ready?",
    answer:
      "No. Booking reserves your pickup window. Wait until your request says Ready before visiting.",
  },
  {
    question: "How will I know when my documents are ready?",
    answer: (
      <>
        Look for a readiness notification and check{" "}
        <Link
          href="/dashboard/transactions"
          prefetch={false}
          className="font-medium text-primary-text underline underline-offset-4"
        >
          your requests after signing in
        </Link>
        . Your request will show Ready when the documents are ready for pickup.
      </>
    ),
  },
  {
    question: "Can I cancel or modify my request?",
    answer:
      "Open your request to see the actions available. Whether you can edit or cancel depends on the request, payment, and pickup status.",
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
            <p className="mt-4 text-sm text-muted-foreground">
              Need more help?{" "}
              <Link href="/help" className="font-medium text-primary-text underline underline-offset-4">
                Visit the Help Center
              </Link>
              .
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
