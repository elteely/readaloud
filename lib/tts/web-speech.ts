import type { TTSProvider } from './provider';

interface Segment {
  text: string;
  lang: 'zh-CN' | 'en-US';
}

// Split mixed text into Chinese vs English runs so each is spoken by a voice
// that can actually pronounce it. A zh-CN voice skips English; an en-US voice
// skips Chinese — so we alternate.
//
// English run = latin words (incl. internal digits/hyphens like "K-pop", "SoFi").
// Everything else (Chinese, standalone numbers, punctuation) → zh-CN, which
// reads digits naturally in Mandarin ("6月13日" → 六月十三日).
function segment(text: string): Segment[] {
  const segs: Segment[] = [];
  const re = /[A-Za-z][A-Za-z0-9'-]*/g; // an English word
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) {
      const zh = text.slice(last, m.index).trim();
      if (zh) segs.push({ text: zh, lang: 'zh-CN' });
    }
    segs.push({ text: m[0], lang: 'en-US' });
    last = re.lastIndex;
  }
  if (last < text.length) {
    const zh = text.slice(last).trim();
    if (zh) segs.push({ text: zh, lang: 'zh-CN' });
  }
  return segs;
}

export class WebSpeechProvider implements TTSProvider {
  speak(text: string, opts: { rate: number }): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!window.speechSynthesis) {
        reject(new Error('Web Speech API not supported in this browser'));
        return;
      }
      window.speechSynthesis.cancel();

      const segs = segment(text);
      if (segs.length === 0) {
        resolve();
        return;
      }

      let i = 0;
      const next = () => {
        if (i >= segs.length) {
          resolve();
          return;
        }
        const seg = segs[i++];
        const utt = new SpeechSynthesisUtterance(seg.text);
        utt.lang = seg.lang;
        utt.rate = opts.rate;
        utt.onend = () => next();
        utt.onerror = (e) => {
          // "interrupted"/"canceled" fire when the user taps another block.
          if (e.error === 'interrupted' || e.error === 'canceled') return resolve();
          // Skip a segment that fails (e.g. missing voice) rather than abort.
          next();
        };
        window.speechSynthesis.speak(utt);
      };
      next();
    });
  }

  stop(): void {
    if (window.speechSynthesis) window.speechSynthesis.cancel();
  }
}
