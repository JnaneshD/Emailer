import { useEffect, useState } from 'react';
import { CATEGORIES, type CategoryKey } from '@/types';

interface SuccessAnimationProps {
  category: CategoryKey;
  recipientCount: number;
  onClose: () => void;
}

const CONFETTI_COLORS = ['#4F46E5', '#059669', '#D97706', '#1D4ED8', '#7C3AED', '#DB2777'];

function Particle({ color, x, delay }: { color: string; x: number; delay: number }) {
  return (
    <div
      className="confetti-particle"
      style={{
        left: `${x}%`,
        top: '-20px',
        backgroundColor: color,
        animationDelay: `${delay}s`,
      }}
    />
  );
}

export function SuccessAnimation({ category, recipientCount, onClose }: SuccessAnimationProps) {
  const [show, setShow] = useState(true);
  const cat = CATEGORIES[category];

  const particles = Array.from({ length: 24 }, (_, i) => ({
    color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
    x: Math.random() * 100,
    delay: Math.random() * 0.8,
  }));

  useEffect(() => {
    const timer = setTimeout(() => {
      setShow(false);
      setTimeout(onClose, 400);
    }, 4000);
    return () => clearTimeout(timer);
  }, [onClose]);

  return (
    <div
      className={`
        fixed inset-0 z-50 flex items-center justify-center p-4
        bg-black/40 backdrop-blur-sm
        transition-opacity duration-400
        ${show ? 'opacity-100' : 'opacity-0'}
      `}
      onClick={onClose}
    >
      {/* Confetti */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {particles.map((p, i) => (
          <Particle key={i} {...p} />
        ))}
      </div>

      {/* Card */}
      <div
        className="relative bg-white rounded-3xl shadow-2xl p-10 max-w-sm w-full text-center animate-fade-in"
        onClick={e => e.stopPropagation()}
      >
        {/* Badge */}
        <div className="text-6xl mb-4 animate-success-bounce">{cat.badge}</div>

        <h2 className="text-2xl font-bold text-foreground mb-2">Recognition Sent! 🎉</h2>
        <p className="text-muted-foreground text-sm mb-1">
          Your <strong className="text-foreground">{cat.label}</strong> recognition was delivered to
        </p>
        <p className="text-2xl font-bold mb-6" style={{ color: cat.colorPrimary }}>
          {recipientCount} {recipientCount === 1 ? 'person' : 'people'}
        </p>

        {/* Colour bar */}
        <div
          className="w-full h-1.5 rounded-full mb-6"
          style={{ background: `linear-gradient(90deg, ${cat.colorPrimary}, ${cat.colorSecondary})` }}
        />

        <button
          onClick={onClose}
          className="w-full py-3 px-6 rounded-xl font-semibold text-white transition-all shadow-md"
          style={{ background: `linear-gradient(135deg, ${cat.colorPrimary}, ${cat.colorSecondary})` }}
        >
          Send Another →
        </button>
      </div>
    </div>
  );
}
