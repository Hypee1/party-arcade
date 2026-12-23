const ARTICLES = new Set(['il', 'lo', 'la', 'i', 'gli', 'le', 'l', 'un', 'uno', 'una', 'the', 'a', 'an']);

const ROMAN: Record<string, string> = {
  ii: '2', iii: '3', iv: '4', v: '5', vi: '6', vii: '7', viii: '8', ix: '9', x: '10',
  xi: '11', xii: '12', xiii: '13', xiv: '14', xv: '15', xvi: '16',
};

/** "L'Aquila" -> "aquila", "Final Fantasy VII" -> "final fantasy 7". */
export function normalize(raw: string): string {
  const words = raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, ' e ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .split(' ');
  while (words.length > 1 && ARTICLES.has(words[0]!)) words.shift();
  return words.map((w, i) => (i > 0 ? (ROMAN[w] ?? w) : w)).join(' ');
}

/** Cifre presenti nel testo: due titoli con numeri diversi non sono mai un refuso l'uno dell'altro. */
export const digitsOf = (s: string): string => (s.match(/\d+/g) ?? []).join(',');
