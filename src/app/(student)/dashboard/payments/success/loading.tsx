import { Skeleton } from "@/components/ui/skeleton";

export default function PaymentStatusLoading() {
  return (
    <div role="status" className="mx-auto flex min-h-[calc(100dvh-10rem)] w-full max-w-md items-center justify-center">
      <span className="sr-only">Checking payment status</span>
      <div className="w-full rounded-xl border border-border/70 bg-card p-6">
        <Skeleton className="mx-auto size-12 rounded-full" />
        <Skeleton className="mx-auto mt-4 h-6 w-52 max-w-full" />
        <Skeleton className="mt-6 h-24 w-full rounded-lg" />
        <Skeleton className="mt-5 h-11 w-full rounded-lg" />
        <Skeleton className="mt-2 h-11 w-full rounded-lg" />
      </div>
    </div>
  );
}
