'use client';

interface Props {
  onImage: (file: File) => void;
}

export default function ImageUploader({ onImage }: Props) {
  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    onImage(file);
  }

  return (
    <div className="flex flex-col gap-4 w-full max-w-sm">
      {/*
        iOS Safari blocks .click() on hidden inputs from JS.
        Using <label htmlFor> means the tap goes directly to the input,
        which iOS allows. The input is visually hidden but not display:none.
      */}
      <input
        id="camera-input"
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFile}
        className="sr-only"
      />
      <label
        htmlFor="camera-input"
        className="flex items-center justify-center gap-3 bg-red-500 hover:bg-red-600 active:bg-red-700
                   text-white text-2xl font-bold rounded-2xl py-6 shadow-lg transition-colors cursor-pointer select-none"
      >
        📷 拍照 Take Photo
      </label>

      <input
        id="gallery-input"
        type="file"
        accept="image/*"
        onChange={handleFile}
        className="sr-only"
      />
      <label
        htmlFor="gallery-input"
        className="flex items-center justify-center gap-3 bg-orange-400 hover:bg-orange-500 active:bg-orange-600
                   text-white text-2xl font-bold rounded-2xl py-6 shadow-lg transition-colors cursor-pointer select-none"
      >
        🖼️ 相册 Photo Library
      </label>
    </div>
  );
}
