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
  signup: 414,
  create: 696,
  verify: 306,
  login: 528,
  profile: 408,
  forgot: 194,
  new: 286,
  document: 626,
  submit: 520,
  details: 676,
  method: 866,
  checkout: 360,
  paid: 410,
  transactions: 286,
  status: 684,
  bell: 130,
  scheduled: 302,
  schedule: 598,
  calendar: 726,
  confirm: 700,
  booked: 422,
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
