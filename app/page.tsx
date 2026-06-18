'use client';

import { useEffect, useRef, useState } from 'react';
import ImageUploader from '@/components/ImageUploader';
import TextOverlay from '@/components/TextOverlay';
import SpeedSlider from '@/components/SpeedSlider';
import { getTTSProvider } from '@/lib/tts/provider';
import { cleanForSpeech } from '@/lib/ocr/provider';
import { saveImage, loadImage, clearImage } from '@/lib/image-store';
import { normalizeImage } from '@/lib/normalize-image';
import type { TextBlock } from '@/lib/ocr/provider';

type Status = 'idle' | 'loading' | 'ready' | 'speaking' | 'error';

const SECRET_KEY = 'readaloud_secret';

function getSavedSecret(): string | null {
  try { return localStorage.getItem(SECRET_KEY); } catch { return null; }
}

export default function Home() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const [secretInput, setSecretInput] = useState('');
  const [secretError, setSecretError] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [blocks, setBlocks] = useState<TextBlock[]>([]);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [hiddenIndices, setHiddenIndices] = useState<Set<number>>(new Set());
  const [status, setStatus] = useState<Status>('idle');
  const [error, setError] = useState<string | null>(null);
  const [rate, setRate] = useState(0.75);
  const [skipPinyin, setSkipPinyin] = useState(false);
  const [containerSize, setContainerSize] = useState({ w: 0, h: 0 });

  useEffect(() => {
    setSecret(getSavedSecret());
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const obs = new ResizeObserver(() =>
      setContainerSize({ w: el.offsetWidth, h: el.offsetHeight })
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [previewUrl]);

  // On mount: if iOS reloaded the page after the camera, recover the pending image.
  useEffect(() => {
    loadImage().then((blob) => {
      if (blob) processBlob(blob);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Takes an already-normalized JPEG blob: shows it and runs OCR.
  function processBlob(blob: Blob) {
    const url = URL.createObjectURL(blob);
    setPreviewUrl(url);
    setBlocks([]);
    setHiddenIndices(new Set());
    setActiveIndex(null);
    setError(null);
    setStatus('loading');

    const form = new FormData();
    form.append('image', blob, 'photo.jpg');
    fetch('/api/ocr', {
      method: 'POST',
      body: form,
      headers: secret ? { 'x-app-secret': secret } : {},
    })
      .then(async (res) => {
        if (res.status === 401) {
          localStorage.removeItem(SECRET_KEY);
          setSecret(null);
          throw new Error('Invalid passphrase');
        }
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body.error ?? `OCR failed (${res.status})`);
        }
        return res.json();
      })
      .then((json) => {
        setBlocks(json.blocks ?? []);
        setStatus('ready');
      })
      .catch((e) => {
        setError(e.message);
        setStatus('error');
      });
  }

  // Normalize (fix rotation, shrink), save to IndexedDB (survives iOS reload), then process.
  function handleImage(file: File) {
    setStatus('loading');
    normalizeImage(file)
      .then((blob) => {
        saveImage(blob).finally(() => processBlob(blob));
      })
      .catch((e) => {
        setError(`Could not read image: ${e.message}`);
        setStatus('error');
        setPreviewUrl('');
      });
  }

  async function readBlock(index: number) {
    const block = blocks[index];
    if (!block) return;
    const text = cleanForSpeech(block.text, skipPinyin);
    if (!text) return;
    setActiveIndex(index);
    setStatus('speaking');
    try {
      const tts = await getTTSProvider();
      await tts.speak(text, { rate });
    } catch (e) {
      console.warn('TTS:', e);
    } finally {
      setStatus('ready');
      setActiveIndex(null);
    }
  }

  function hideBlock(index: number) {
    setHiddenIndices((prev) => new Set(prev).add(index));
  }

  function restoreBlocks() {
    setHiddenIndices(new Set());
  }

  async function readAll() {
    const tts = await getTTSProvider();
    const sorted = [...blocks]
      .map((b, i) => ({ b, i }))
      .filter(({ i }) => !hiddenIndices.has(i))
      .sort((a, b) => a.b.boundingBox.y - b.b.boundingBox.y || a.b.boundingBox.x - b.b.boundingBox.x);
    setStatus('speaking');
    for (const { b, i } of sorted) {
      const text = cleanForSpeech(b.text, skipPinyin);
      if (!text) continue;
      setActiveIndex(i);
      await tts.speak(text, { rate });
    }
    setStatus('ready');
    setActiveIndex(null);
  }

  function stop() {
    getTTSProvider().then((tts) => tts.stop());
    setStatus('ready');
    setActiveIndex(null);
  }

  // ── Lock screen ──────────────────────────────────────────────
  if (!secret) {
    return (
      <main className="min-h-screen bg-amber-50 flex flex-col items-center justify-center gap-6 px-6 py-12">
        <div className="text-center">
          <h1 className="text-5xl font-bold text-red-600 mb-2">📖 读一读</h1>
          <p className="text-gray-600 text-lg">Enter passphrase to continue</p>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const val = secretInput.trim();
            if (!val) return;
            localStorage.setItem(SECRET_KEY, val);
            setSecret(val);
            setSecretError(false);
          }}
          className="flex flex-col gap-3 w-full max-w-xs"
        >
          <input
            type="password"
            value={secretInput}
            onChange={(e) => { setSecretInput(e.target.value); setSecretError(false); }}
            placeholder="Passphrase"
            className="border-2 border-gray-300 rounded-xl px-4 py-3 text-lg text-center focus:border-red-400 outline-none"
            autoFocus
          />
          {secretError && (
            <p className="text-red-500 text-sm text-center">Wrong passphrase. Try again.</p>
          )}
          <button
            type="submit"
            className="bg-red-500 hover:bg-red-600 text-white font-bold py-3 rounded-xl transition-colors"
          >
            Enter
          </button>
        </form>
      </main>
    );
  }

  // ── Home screen ──────────────────────────────────────────────
  if (!previewUrl) {
    return (
      <main className="min-h-screen bg-amber-50 flex flex-col items-center justify-center gap-8 px-6 py-12">
        <div className="text-center">
          <h1 className="text-5xl font-bold text-red-600 mb-2">📖 读一读</h1>
          <p className="text-gray-600 text-lg">ReadAloud — Chinese Magazine Reader</p>
        </div>
        <ImageUploader onImage={handleImage} />
        <p className="text-gray-400 text-sm text-center max-w-xs">
          Take a photo or upload a page.<br />
          Tap any text block to hear it read aloud in Mandarin.
        </p>
      </main>
    );
  }

  // ── Reader screen ─────────────────────────────────────────────
  return (
    <main className="min-h-screen bg-gray-900 flex flex-col items-center">
      {/* Top bar */}
      <div className="w-full bg-gray-800 flex items-center gap-3 px-4 py-3">
        <button
          onClick={() => { setPreviewUrl(null); stop(); clearImage(); }}
          className="text-white text-2xl leading-none px-1"
        >←</button>
        <h1 className="text-white font-bold text-lg flex-1">📖 读一读</h1>
        {status === 'loading' && (
          <span className="text-yellow-300 text-sm animate-pulse">Scanning…</span>
        )}
        {status === 'error' && (
          <span className="text-red-400 text-sm">Error</span>
        )}
      </div>

      {/* Image + overlay */}
      <div ref={containerRef} className="relative w-full max-w-2xl">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={previewUrl}
          alt="Magazine page"
          className="w-full h-auto block"
          onLoad={() => {
            const el = containerRef.current;
            if (el) setContainerSize({ w: el.offsetWidth, h: el.offsetHeight });
          }}
        />
        {status !== 'loading' && blocks.length > 0 && (
          <TextOverlay
            blocks={blocks}
            activeIndex={activeIndex}
            hiddenIndices={hiddenIndices}
            onTap={readBlock}
            onHide={hideBlock}
            containerWidth={containerSize.w}
            containerHeight={containerSize.h}
          />
        )}
      </div>

      {/* Error message */}
      {status === 'error' && error && (
        <div className="bg-red-900 text-red-200 rounded-xl mx-4 mt-4 p-4 text-sm max-w-md w-full">
          <strong>OCR Error:</strong> {error}
        </div>
      )}

      {/* Controls */}
      {status !== 'loading' && (
        <div className="w-full max-w-2xl bg-gray-800 rounded-t-2xl mt-auto p-4 flex flex-col gap-4">
          <SpeedSlider rate={rate} onChange={setRate} />
          <label className="flex items-center gap-2 text-gray-300 text-sm select-none">
            <input
              type="checkbox"
              checked={skipPinyin}
              onChange={(e) => setSkipPinyin(e.target.checked)}
              className="w-5 h-5 accent-red-500"
            />
            跳过拼音 / 英文 — Skip pinyin &amp; English (for kids&apos; books)
          </label>
          <div className="flex gap-3">
            <button
              onClick={readAll}
              disabled={status === 'speaking' || blocks.length === 0}
              className="flex-1 bg-red-500 disabled:opacity-40 hover:bg-red-600 text-white font-bold py-3 rounded-xl transition-colors"
            >
              ▶ 全部朗读 Read All
            </button>
            {status === 'speaking' && (
              <button onClick={stop}
                className="bg-gray-600 hover:bg-gray-500 text-white font-bold py-3 px-5 rounded-xl transition-colors">
                ■ Stop
              </button>
            )}
            {hiddenIndices.size > 0 && status !== 'speaking' && (
              <button onClick={restoreBlocks}
                className="bg-gray-600 hover:bg-gray-500 text-white text-sm font-bold py-3 px-4 rounded-xl transition-colors">
                ↺ Restore {hiddenIndices.size}
              </button>
            )}
          </div>
          {status === 'ready' && blocks.length > 0 && (
            <p className="text-gray-400 text-sm text-center">Tap a box to read it · Hold to remove it</p>
          )}
          {status === 'ready' && blocks.length === 0 && (
            <p className="text-gray-400 text-sm text-center">No text detected. Try a clearer photo.</p>
          )}
        </div>
      )}
    </main>
  );
}
