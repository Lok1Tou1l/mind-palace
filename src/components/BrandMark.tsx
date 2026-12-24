import logoUrl from '../assets/images/logo/writers_mind_palace_icon.svg';

interface BrandMarkProps {
  size?: 'sm' | 'md' | 'lg';
}

const SIZE_CLASSES = {
  sm: 'w-6 h-6 p-0.5 rounded-[6px]',
  md: 'w-8 h-8 p-1 rounded-[8px]',
  lg: 'w-14 h-14 p-2 rounded-[12px]',
};

export function BrandMark({ size = 'md' }: BrandMarkProps) {
  return (
    <span
      className={`inline-flex items-center justify-center bg-[var(--mark-bg)] border border-[var(--border-subtle)] shrink-0 ${SIZE_CLASSES[size]}`}
      aria-hidden="true"
    >
      <img
        src={logoUrl}
        alt=""
        className="w-full h-full object-contain"
        draggable={false}
      />
    </span>
  );
}
