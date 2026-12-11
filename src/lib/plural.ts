export function plural(count: number, singular: string, pluralForm?: string): string {
  if (count === 1) return `${count} ${singular}`
  return `${count} ${pluralForm ?? `${singular}s`}`
}
