'use client';

import { Download, Plus, Share, SquarePlus } from 'lucide-react';
import Image from 'next/image';
import { useEffect, useState } from 'react';
import { useInstallApp } from '@/components/pwa-provider';
import { Button } from '@/components/ui/button';
import {
  Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle,
} from '@/components/ui/sheet';
import { useIsMobile } from '@/hooks/use-mobile';
import { canSuggestInstall, postponeInstall } from '@/lib/install-app';

export function InstallPrompt() {
  const action = useInstallApp();
  const mobile = useIsMobile();
  const [stage, setStage] = useState<'waiting' | 'offer' | 'steps' | 'dismissed'>('waiting');

  useEffect(() => {
    if (!mobile || !action || stage !== 'waiting' || !canSuggestInstall(window)) return;
    const timer = window.setTimeout(() => {
      // Don't interrupt a menu, dialog or form opened while the dashboard loaded.
      if (document.hidden || document.querySelector('[role="dialog"], [role="menu"]') ||
          document.activeElement?.matches('input, textarea, select, [contenteditable]')) return;
      if (canSuggestInstall(window)) setStage('offer');
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [action, mobile, stage]);

  if (!mobile || !action) return null;

  function dismiss() {
    postponeInstall(window);
    setStage('dismissed');
  }

  const steps = stage === 'steps' && !action.prompt;
  return (
    <Sheet open={stage === 'offer' || stage === 'steps'} onOpenChange={(next) => { if (!next) dismiss(); }}>
      <SheetContent
        side="bottom"
        className="mx-auto max-h-[90dvh] max-w-md gap-5 overflow-y-auto rounded-t-3xl px-5 pt-6 pb-[calc(1.25rem+env(safe-area-inset-bottom))]"
      >
        <SheetHeader className="gap-2 p-0">
          <div className="flex items-center gap-3 pr-9">
            <Image src="/pwa/192.png" width={48} height={48} alt="" className="rounded-xl border" />
            <SheetTitle className="text-xl font-semibold">Install OneClick</SheetTitle>
          </div>
          <SheetDescription className="text-base">
            Check requests and pickup appointments from your home screen.
          </SheetDescription>
        </SheetHeader>
        {steps && (action.ios ? (
          <>
            <ol className="space-y-3 text-base">
              <li className="flex gap-3"><Share aria-hidden className="size-5 shrink-0" />1. Tap Share in your browser.</li>
              <li className="flex gap-3"><SquarePlus aria-hidden className="size-5 shrink-0" />2. Choose Add to Home Screen.</li>
              <li className="flex gap-3"><Plus aria-hidden className="size-5 shrink-0" />3. Turn on Open as Web App if shown, then tap Add.</li>
            </ol>
            <p className="text-sm text-muted-foreground">Missing the option? Open this page in Safari.</p>
          </>
        ) : <p className="text-base">{action.instructions}</p>)}
        {steps ? (
          <Button onClick={dismiss}>Got it</Button>
        ) : (
          <div className="flex flex-wrap gap-2">
            <Button className="grow" variant="outline" onClick={dismiss}>Not now</Button>
            <Button className="grow" onClick={() => {
              if (!action.prompt) return setStage('steps');
              setStage('dismissed');
              void action.prompt();
            }}>
              <Download aria-hidden />
              {action.prompt ? 'Install app' : 'How to install'}
            </Button>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
