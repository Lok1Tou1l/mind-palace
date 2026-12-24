import { useEffect, useState } from 'react';
import introSvg from '../assets/images/logo/writers_mind_palace_intro.svg';

interface IntroSplashProps {
  onFinish: () => void;
}

export function IntroSplash({ onFinish }: IntroSplashProps) {
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const holdMs = prefersReduced ? 450 : 2150;
    const fadeMs = prefersReduced ? 200 : 480;

    const fadeTimer = window.setTimeout(() => setFading(true), holdMs);
    const doneTimer = window.setTimeout(() => onFinish(), holdMs + fadeMs);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        window.clearTimeout(fadeTimer);
        window.clearTimeout(doneTimer);
        setFading(true);
        window.setTimeout(onFinish, 220);
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onFinish]);

  const handleSkip = () => {
    setFading(true);
    window.setTimeout(onFinish, 220);
  };

  return (
    <div
      onClick={handleSkip}
      role="presentation"
      className={`fixed inset-0 z-50 bg-[#17131F] flex flex-col items-center justify-center gap-4 transition-opacity duration-500 ease-out cursor-pointer ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="w-40 h-40 sm:w-48 sm:h-48 flex items-center justify-center">
        <img
          src={introSvg}
          alt="Writer's Mind Palace"
          className="w-full h-full object-contain"
          draggable={false}
        />
      </div>
      <p
        className={`font-serif text-2xl sm:text-3xl tracking-tight text-[#F0E8DC] transition-all duration-700 ease-out ${
          fading ? 'opacity-0 translate-y-1' : 'opacity-95 translate-y-0'
        }`}
      >
        Writer's Mind Palace
      </p>
      <p className="text-[11px] text-[#766D7C] mt-6">Click anywhere to skip</p>
    </div>
  );
}
