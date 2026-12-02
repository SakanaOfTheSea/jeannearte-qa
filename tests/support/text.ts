/** One treatment at one duration, as any page of the site states it. */
export type Offer = { id: string; minutes: number; euros: number };

/** The site sets prices with no-break spaces ("70 €"); tests compare plain text. */
export function clean(text: string | null | undefined): string {
  return (text ?? '').replace(/[  ⁠\s]+/g, ' ').trim();
}

/**
 * "70 €", "dès 70 €", "+ 10 €" → 70, 70, 10; and "€ 70", as Dutch writes it → 70.
 * Throws when there is no amount: a price that cannot be read is a failure, not a zero.
 */
export function euros(text: string | null | undefined): number {
  const amount = '(\\d+(?:[.,]\\d{1,2})?)';
  const match = clean(text).match(new RegExp(`${amount}\\s*€|€\\s*${amount}`));
  if (!match) throw new Error(`No euro amount in "${clean(text)}"`);
  return Number((match[1] ?? match[2]).replace(',', '.'));
}

/** "50 min", "50 мин", "50 хв" → 50. The unit is translated, the number is not. */
export function minutes(text: string | null | undefined): number {
  const match = clean(text).match(/(\d+)/);
  if (!match) throw new Error(`No duration in "${clean(text)}"`);
  return Number(match[1]);
}

/** Stable order, so two lists of offers compare with toEqual and the diff names the odd one out. */
export function sortOffers(offers: Offer[]): Offer[] {
  return [...offers].sort((a, b) => a.id.localeCompare(b.id) || a.minutes - b.minutes);
}

/** "+32 472 92 47 01" → "32472924701": how a phone number appears inside tel: and wa.me links. */
export function digits(text: string | null | undefined): string {
  return (text ?? '').replace(/\D+/g, '');
}
