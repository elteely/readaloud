export interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface TextBlock {
  text: string;
  boundingBox: BoundingBox;
}

// Pinyin tone-marked vowels (the telltale sign of romanization).
const TONE_VOWELS = 'āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü';

// Strip pinyin (latin letters + digits) so TTS doesn't speak the romanization
// printed above characters in annotated kids' books. CJK + punctuation only.
export function cjkOnly(s: string): string {
  const re = new RegExp(`[a-zA-Z0-9${TONE_VOWELS}\\u0300-\\u036f]`, 'g');
  return s.replace(re, '').replace(/\s+/g, '');
}

// Prepare a block's text for speech.
//  - skipPinyin = true  → kids' books: drop all latin/numbers (pinyin above chars)
//  - skipPinyin = false → normal articles: keep English words & numbers, but
//    still drop stray pinyin syllables that carry tone marks.
export function cleanForSpeech(s: string, skipPinyin: boolean): string {
  if (skipPinyin) return cjkOnly(s);
  // Remove only words containing a tone-marked vowel; keep plain English/numbers.
  const re = new RegExp(
    `[A-Za-z]*[${TONE_VOWELS}][A-Za-z${TONE_VOWELS}\\u0300-\\u036f]*`,
    'g'
  );
  return s.replace(re, '').replace(/[ \t]+/g, ' ').trim();
}
