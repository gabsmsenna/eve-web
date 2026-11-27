export function requireValue<T>(value: T | null | undefined, name: string): T {
  if (value == null) throw new Error(`Missing required ${name}.`);
  return value;
}
