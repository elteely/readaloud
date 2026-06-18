'use client';

interface Props {
  rate: number;
  onChange: (rate: number) => void;
}

export default function SpeedSlider({ rate, onChange }: Props) {
  return (
    <div className="flex items-center gap-3 w-full">
      <span className="text-lg">🐢</span>
      <input
        type="range" min={0.5} max={1.0} step={0.05}
        value={rate}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="flex-1 accent-red-500"
      />
      <span className="text-lg">🐇</span>
      <span className="text-sm text-gray-600 w-10">{rate.toFixed(2)}×</span>
    </div>
  );
}
