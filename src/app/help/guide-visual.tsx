import { Bell, Download, Mail } from 'lucide-react';
import Image from 'next/image';

import type { Visual } from './guide-data';

export function GuideVisual({ visual }: { visual: Visual }): React.JSX.Element {
  if (visual.kind === 'capture') {
    return (
      <Image
        src={`/help/en/${visual.key}.webp`}
        alt={visual.alt}
        width={visual.width}
        height={visual.height}
        unoptimized
        className="h-auto w-full max-w-[390px] rounded-lg border"
      />
    );
  }

  const { format, label, heading, body, highlight } = visual;
  const Icon = format === 'install' ? Download : format === 'notification' ? Bell : Mail;
  return (
    <figure className="max-w-[390px] overflow-hidden rounded-lg border bg-background">
      <figcaption className="flex items-center gap-2 border-b bg-muted/50 px-2 py-2 text-sm text-muted-foreground @min-[16rem]/help:px-4">
        <Icon aria-hidden className="size-4 shrink-0" />
        {label}
      </figcaption>
      <div className="space-y-2 p-2 text-base @min-[16rem]/help:p-4">
        {format === 'inbox' && <p className="text-sm text-muted-foreground">{body}</p>}
        <p className="font-semibold">{heading}</p>
        {format !== 'inbox' && <p>{body}</p>}
        {format === 'code' ? (
          <p className="rounded-md border-2 border-primary bg-muted/30 py-2 text-center text-xl font-semibold tracking-wide tabular-nums">
            {highlight}
          </p>
        ) : (
          format !== 'notification' && (
            <p className="border-l-2 border-primary pl-3 font-medium">{highlight}</p>
          )
        )}
      </div>
    </figure>
  );
}
