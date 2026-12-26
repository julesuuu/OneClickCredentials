"use client";

import { UserButton } from "@daveyplate/better-auth-ui/workspace";
import type { ReactElement } from "react";
import { Providers } from "@/app/providers";

export default function PublicAccountMenu({ trigger }: { trigger: ReactElement }) {
  return (
    <Providers>
      <UserButton
        size="icon"
        trigger={trigger}
        classNames={{
          content: {
            base: "min-w-0 max-w-[calc(100vw-1rem)]",
            user: {
              base: "min-w-0",
              content: "min-w-0",
              title: "truncate",
              subtitle: "truncate",
            },
          },
        }}
      />
    </Providers>
  );
}
