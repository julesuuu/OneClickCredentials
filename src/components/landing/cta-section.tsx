import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export function CTASection() {
  return (
    <section className="w-full bg-background py-16 md:py-20">
      <div className="container mx-auto max-w-6xl px-4 sm:px-6">
        <Card className="overflow-hidden py-0">
          <CardContent className="flex flex-col gap-6 p-8 sm:p-10 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-xl space-y-2">
              <p className="font-mono text-xs font-medium tracking-wider uppercase text-primary">
                Get Started
              </p>
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Ready to request your documents?
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
                Create your student profile once and manage requests, payments,
                and registrar pickup schedules online.
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <Button asChild size="lg" className="min-h-11 font-medium">
                <Link href="/auth/sign-up">
                  Create Free Account
                  <ArrowRight data-icon="inline-end" className="h-4 w-4" />
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="min-h-11 font-medium"
              >
                <Link href="/auth/sign-in">Sign In</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
