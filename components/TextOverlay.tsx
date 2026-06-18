'use client';

import { useRef } from 'react';
import type { TextBlock } from '@/lib/ocr/provider';

interface Props {
  blocks: TextBlock[];
  activeIndex: number | null;
  hiddenIndices: Set<number>;
  onTap: (index: number) => void;
  onHide: (index: number) => void;
  containerWidth: number;
  containerHeight: number;
}

export default function TextOverlay({ blocks, activeIndex, hiddenIndices, onTap, onHide, containerWidth, containerHeight }: Props) {
  // Long-press detection (500 ms)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const suppressNextClick = useRef(false);

  function startLongPress(index: number) {
    timerRef.current = setTimeout(() => {
      suppressNextClick.current = true;
      onHide(index);
    }, 500);
  }

  function cancelLongPress() {
    if (timerRef.current) clearTimeout(timerRef.current);
  }

  function handleClick(index: number) {
    if (suppressNextClick.current) {
      suppressNextClick.current = false;
      return;
    }
    onTap(index);
  }

  return (
    <div className="absolute inset-0 pointer-events-none">
      {blocks.map((block, i) => {
        if (hiddenIndices.has(i)) return null;
        const isActive = i === activeIndex;
        return (
          <button
            key={i}
            onClick={() => handleClick(i)}
            onMouseDown={() => startLongPress(i)}
            onMouseUp={cancelLongPress}
            onMouseLeave={cancelLongPress}
            onTouchStart={() => startLongPress(i)}
            onTouchEnd={cancelLongPress}
            onTouchCancel={cancelLongPress}
            onContextMenu={(e) => { e.preventDefault(); onHide(i); }}
            style={{
              position: 'absolute',
              left: `${block.boundingBox.x * 100}%`,
              top: `${block.boundingBox.y * 100}%`,
              width: `${block.boundingBox.width * 100}%`,
              height: `${block.boundingBox.height * 100}%`,
              pointerEvents: 'auto',
            }}
            className={`rounded border-2 transition-colors ${
              isActive
                ? 'bg-yellow-300/50 border-yellow-400'
                : 'bg-transparent border-red-400/60 hover:bg-red-100/30'
            }`}
            aria-label={`Read block: ${block.text.slice(0, 20)}`}
          />
        );
      })}
    </div>
  );
}
