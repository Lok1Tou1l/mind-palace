import { useEffect, useState } from 'react';
import { getLocalImage } from '../lib/localImages';
import { resolveAssetPath } from '../lib/platform';

interface SmartImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
  fallbackSubtitle?: string;
  onClick?: () => void;
}

export function SmartImage({
  src,
  alt,
  className = 'w-full h-full object-cover',
  fallbackTitle,
  fallbackSubtitle,
  onClick,
}: SmartImageProps) {
  const [resolved, setResolved] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    setFailed(false);
    if (!src) {
      setResolved(null);
      return;
    }
    if (src.startsWith('local://')) {
      getLocalImage(src)
        .then((data) => {
          if (active) {
            setResolved(data);
            if (!data) setFailed(true);
          }
        })
        .catch(() => {
          if (active) setFailed(true);
        });
    } else {
      setResolved(resolveAssetPath(src));
    }
    return () => {
      active = false;
    };
  }, [src]);

  if (!src || failed || !resolved) {
    return (
      <div
        onClick={onClick}
        className={`flex flex-col items-center justify-center bg-[var(--bg-elevated)] text-[var(--text-secondary)] p-5 text-center select-none ${
          onClick ? 'cursor-pointer' : ''
        } ${className}`}
        role="img"
        aria-label={alt}
      >
        <span className="font-serif text-xl text-[var(--text-primary)] line-clamp-2">
          {fallbackTitle || alt}
        </span>
        {fallbackSubtitle && (
          <span className="text-xs text-[var(--text-muted)] mt-1 line-clamp-1">{fallbackSubtitle}</span>
        )}
      </div>
    );
  }

  return (
    <img
      src={resolved}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      onClick={onClick}
      className={`${className} ${onClick ? 'cursor-pointer' : ''}`}
    />
  );
}
