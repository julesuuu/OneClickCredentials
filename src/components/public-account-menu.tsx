"use client";

import { UserButton } from "@daveyplate/better-auth-ui";
import type { ReactElement } from "react";
import { Providers } from "@/app/providers";

export default function PublicAccountMenu({ trigger }: { trigger: ReactElement }) {
  return (
    <Providers>
      <UserButton size="icon" trigger={trigger} />
    </Providers>
  );
}
