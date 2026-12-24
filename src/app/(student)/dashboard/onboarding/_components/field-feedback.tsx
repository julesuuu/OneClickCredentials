export type FieldErrors = Record<string, string[]>;

export function fieldFeedback(name: string, errors?: FieldErrors) {
  const messages = errors?.[name];
  const id = `${name}-error`;
  return {
    attributes: messages
      ? { "aria-invalid": true, "aria-describedby": id } as const
      : {},
    message: messages && (
      <p id={id} className="text-sm font-medium text-foreground">
        {messages.join(", ")}
      </p>
    ),
  };
}
