import { useState } from 'react';
import { Hexagon } from 'lucide-react';

interface ProductImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export function ProductImage({ src, alt, className = '', fallbackLabel }: ProductImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-stone-100 via-zinc-100 to-amber-50/60 text-zinc-500 p-6 ${className}`}
        role="img"
        aria-label={alt}
      >
        <Hexagon className="w-8 h-8 text-amber-700/60 mb-2" strokeWidth={1.5} />
        <span className="text-xs font-medium text-zinc-600 text-center">
          {fallbackLabel || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
