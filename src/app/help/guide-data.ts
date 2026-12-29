export const HELP_GUIDE_IDS = [
  'sign-in',
  'otp',
  'install',
  'request',
  'payment',
  'tracking',
  'notifications',
  'pickup',
  'troubleshooting',
] as const;

export type HelpGuideId = (typeof HELP_GUIDE_IDS)[number];

export function isHelpGuideId(value: unknown): value is HelpGuideId {
  return (
    typeof value === 'string' &&
    (HELP_GUIDE_IDS as readonly string[]).includes(value)
  );
}

// Both languages illustrate the same English controls at 780px wide.
const heights = {
  signup: 340,
  create: 660,
  verify: 330,
  login: 508,
  profile: 336,
  forgot: 216,
  new: 226,
  document: 480,
  submit: 464,
  details: 518,
  method: 904,
  checkout: 394,
  paid: 380,
  transactions: 226,
  status: 436,
  bell: 138,
  scheduled: 256,
  schedule: 438,
  calendar: 668,
  confirm: 600,
  booked: 424,
};

export const capture = (key: keyof typeof heights, alt: string) => ({
  kind: 'capture' as const,
  key,
  width: 780,
  height: heights[key],
  alt,
});

export type Visual =
  | ReturnType<typeof capture>
  | {
      kind: 'example';
      key: string;
      format: 'inbox' | 'email' | 'code' | 'notification' | 'install';
      label: string;
      heading: string;
      body: string;
      highlight: string;
    };

export interface Step {
  instruction: string;
  visual?: Visual;
  note?: string;
}

export interface Guide {
  id: HelpGuideId;
  title: string;
  steps: readonly Step[];
}
