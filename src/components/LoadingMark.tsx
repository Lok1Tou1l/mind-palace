import loadingSvg from '../assets/images/logo/writers_mind_palace_loading.svg';

interface LoadingMarkProps {
  label?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  inline?: boolean;
}

const TILE_SIZES = {
  xs: 'w-5 h-5 p-0.5 rounded-[5px]',
  sm: 'w-10 h-10 p-1.5 rounded-[8px]',
  md: 'w-16 h-16 p-2 rounded-[10px]',
  lg: 'w-24 h-24 p-3 rounded-[16px]',
};

export function LoadingMark({ label, size = 'md', inline = false }: LoadingMarkProps) {
  if (inline) {
    return (
      <span className="inline-flex items-center gap-2" role="status" aria-live="polite">
        <span className={`inline-flex items-center justify-center bg-[var(--mark-bg)] shrink-0 ${TILE_SIZES[size]}`}>
          <img
            src={loadingSvg}
            alt="Loading"
            className="w-full h-full object-contain"
            draggable={false}
          />
        </span>
        {label && <span>{label}</span>}
      </span>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center gap-3" role="status" aria-live="polite">
      <div className={`inline-flex items-center justify-center bg-[var(--mark-bg)] border border-[var(--border-subtle)] ${TILE_SIZES[size]}`}>
        <img
          src={loadingSvg}
          alt="Loading"
          className="w-full h-full object-contain"
          draggable={false}
        />
      </div>
      {label && <p className="text-xs text-[var(--text-secondary)]">{label}</p>}
    </div>
  );
}

interface LoadingOverlayProps {
  label: string;
  fullScreen?: boolean;
}

export function LoadingOverlay({ label, fullScreen = false }: LoadingOverlayProps) {
  return (
    <div
      className={`${
        fullScreen ? 'fixed inset-0 z-50' : 'absolute inset-0 z-20'
      } bg-[var(--bg-primary)]/88 backdrop-blur-[3px] flex items-center justify-center p-6`}
      role="status"
      aria-live="polite"
    >
      <LoadingMark size={fullScreen ? 'lg' : 'md'} label={label} />
    </div>
  );
}
