import { useEffect, useState } from 'react';
import { ShieldCheck, ShoppingBag } from 'lucide-react';
import { toWebpUrl } from '../data/imagePlaceholders';

export interface FlyBallPayload {
  id: number;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  imageUrl?: string;
  variant?: 'cart' | 'account';
  targetSelector?: string;
}

/** Build a parabolic fly-orb payload from a source DOM element to the first visible target element. */
export function createParabolicFlyPayload(
  sourceEl: HTMLElement | null | undefined,
  targetSelector: string,
  extra?: Pick<FlyBallPayload, 'imageUrl' | 'variant'>
): FlyBallPayload | null {
  if (typeof window === 'undefined' || !sourceEl) return null;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return null;

  const targets = Array.from(document.querySelectorAll<HTMLElement>(targetSelector));
  const target = targets.find((el) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  });
  if (!target) return null;

  const srcRect = sourceEl.getBoundingClientRect();
  const dstRect = target.getBoundingClientRect();
  if (srcRect.width === 0 || srcRect.height === 0) return null;

  return {
    id: Date.now() + Math.floor(Math.random() * 10000),
    startX: srcRect.left + srcRect.width / 2,
    startY: srcRect.top + srcRect.height / 2,
    endX: dstRect.left + dstRect.width / 2,
    endY: dstRect.top + dstRect.height / 2,
    targetSelector,
    ...extra,
  };
}

function FlyingBall({
  ball,
  onDone,
}: {
  ball: FlyBallPayload;
  onDone: (id: number) => void;
}) {
  const [pos, setPos] = useState({
    x: ball.startX,
    y: ball.startY,
    scale: 1,
    rotate: 0,
    opacity: 1,
  });

  useEffect(() => {
    const duration = 560;
    const startTime = performance.now();
    // Parabolic volleyball apex above whichever point is higher (works upward on desktop & lob-then-drop on mobile)
    const ctrlX = (ball.startX + ball.endX) / 2;
    const arcLift = Math.max(72, Math.min(165, Math.abs(ball.endX - ball.startX) * 0.22 + 72));
    const ctrlY = Math.min(ball.startY, ball.endY) - arcLift;

    let rafId = 0;

    const step = (now: number) => {
      const rawT = Math.min(1, (now - startTime) / duration);
      // Smooth cubic ease-in-out
      const t = rawT < 0.5 ? 2 * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 2) / 2;
      const omt = 1 - t;

      // Quadratic Bezier parabola B(t)
      const x = omt * omt * ball.startX + 2 * omt * t * ctrlX + t * t * ball.endX;
      const y = omt * omt * ball.startY + 2 * omt * t * ctrlY + t * t * ball.endY;
      const scale = rawT < 0.3 ? 1 + rawT * 0.45 : 1.135 - (rawT - 0.3) * 0.92;
      const rotate = t * 360;
      const opacity = rawT > 0.85 ? Math.max(0.2, 1 - (rawT - 0.85) * 4) : 1;

      setPos({ x, y, scale, rotate, opacity });

      if (rawT < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        // Trigger brief catch-pop on visible target pill
        const selector = ball.targetSelector || '[data-cart-target="true"]';
        const targets = document.querySelectorAll<HTMLElement>(selector);
        targets.forEach((el) => {
          const r = el.getBoundingClientRect();
          if (r.width > 0 && r.height > 0) {
            el.style.transition = 'transform 180ms cubic-bezier(0.34, 1.56, 0.64, 1)';
            el.style.transform = 'scale(1.09)';
            window.setTimeout(() => {
              el.style.transform = '';
            }, 190);
          }
        });
        onDone(ball.id);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [ball, onDone]);

  const imgSrc = toWebpUrl(ball.imageUrl) || ball.imageUrl;
  const isAccount = ball.variant === 'account';

  return (
    <div
      aria-hidden="true"
      className={`fixed top-0 left-0 z-[1250] pointer-events-none flex h-11 w-11 items-center justify-center overflow-hidden rounded-full border-2 ${
        isAccount
          ? 'border-[#16A34A] bg-gradient-to-br from-[#1B4332] to-[#16A34A] shadow-[0_10px_28px_rgba(22,163,74,0.5)]'
          : 'border-[#EA580C] bg-white shadow-[0_10px_24px_rgba(234,88,12,0.45)]'
      }`}
      style={{
        transform: `translate3d(${pos.x - 22}px, ${pos.y - 22}px, 0) scale(${pos.scale}) rotate(${pos.rotate}deg)`,
        opacity: pos.opacity,
        willChange: 'transform, opacity',
      }}
    >
      {isAccount ? (
        <ShieldCheck className="h-5 w-5 text-[#FDE047]" />
      ) : imgSrc ? (
        <img src={imgSrc} alt="" className="h-full w-full object-cover" />
      ) : (
        <ShoppingBag className="h-5 w-5 text-[#EA580C]" />
      )}
    </div>
  );
}

export function CartFlyOverlay({
  balls,
  onComplete,
}: {
  balls: FlyBallPayload[];
  onComplete: (id: number) => void;
}) {
  if (balls.length === 0) return null;
  return (
    <>
      {balls.map((b) => (
        <FlyingBall key={b.id} ball={b} onDone={onComplete} />
      ))}
    </>
  );
}
