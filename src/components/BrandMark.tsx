import logoUrl from '../assets/images/logo/writers_mind_palace_icon.svg';

interface BrandMarkProps {
  size?: 'sm' | 'md' | 'lg';
}

const SIZE_CLASSES = {
  sm: 'w-6 h-6 p-0.5 rounded-[5px]',
  md: 'w-8 h-8 p-1 rounded-[6px]',
  lg: 'w-14 h-14 p-2 rounded-[10px]',
};

export function BrandMark({ size = 'md' }: BrandMarkProps) {
  return (
    <span
      className={`inline-flex items-center justify-center bg-[#181715] shrink-0 ${SIZE_CLASSES[size]}`}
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
