'use client';

import { Download } from 'lucide-react';
import { useId, useState } from 'react';
import { useInstallApp } from '@/components/pwa-provider';
import { postponeInstall } from '@/lib/install-app';
import { SidebarMenuButton, SidebarMenuItem, useSidebar } from '@/components/ui/sidebar';

export function InstallApp() {
  const action = useInstallApp();
  const { isMobile, setOpen } = useSidebar();
  const [expanded, setExpanded] = useState(false);
  const id = useId();
  if (!action) return null;

  return (
    <SidebarMenuItem className="pb-1 group-data-[collapsible=icon]:my-1">
      <SidebarMenuButton
        type="button"
        tooltip="Install app"
        className="min-h-11 md:min-h-0 group-data-[collapsible=icon]:min-h-0"
        aria-expanded={action.instructions ? expanded : undefined}
        aria-controls={action.instructions ? id : undefined}
        onClick={() => {
          if (action.prompt) return void action.prompt();
          postponeInstall(window);
          if (!isMobile) setOpen(true);
          setExpanded(!expanded);
        }}
      >
        <Download aria-hidden="true" />
        <span>Install app</span>
      </SidebarMenuButton>
      {action.instructions && (
        <p id={id} hidden={!expanded} className="px-2 py-1 text-sm group-data-[collapsible=icon]:hidden">
          {action.instructions}
        </p>
      )}
    </SidebarMenuItem>
  );
}
