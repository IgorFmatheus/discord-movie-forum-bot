/** Cuts text at the limit, ending with an ellipsis. */
export function truncate(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max - 1)}…`;
}

/** Strips accents and normalizes for comparison (e.g. "Ação" === "acao"). */
export function normalizeForCompare(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
}

/** Blank means: undefined, null, '' or the "N/A" OMDb uses. */
export function isBlank(value: unknown): value is null | undefined | '' {
  return value === undefined || value === null || value === '' || value === 'N/A';
}
