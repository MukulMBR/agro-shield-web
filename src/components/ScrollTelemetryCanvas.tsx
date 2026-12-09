import { useEffect, useRef } from 'react';

interface ScrollTelemetryCanvasProps {
  progress: number; // 0 to 1
  activeStage: number; // 0 to 3
  reducedMotion?: boolean;
}

/**
 * Daylight Botanical Crop-Protection Canvas.
 * Smoothly illustrates early pest detection -> CIB&RC selection -> mist spray -> golden harvest.
 */
export function ScrollTelemetryCanvas({
  progress,
  activeStage,
  reducedMotion = false,
}: ScrollTelemetryCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const progressRef = useRef(progress);
  progressRef.current = progress;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let t = 0;

    const particles = Array.from({ length: 48 }, (_, i) => ({
      x: ((i * 73) % 100) / 100,
      y: ((i * 41) % 100) / 100,
      r: 2 + (i % 4),
      speed: 0.4 + (i % 5) * 0.2,
    }));

    const draw = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      if (canvas.width !== Math.floor(rect.width * dpr) || canvas.height !== Math.floor(rect.height * dpr)) {
        canvas.width = Math.max(300, Math.floor(rect.width * dpr));
        canvas.height = Math.max(220, Math.floor(rect.height * dpr));
      }

      const w = canvas.width;
      const h = canvas.height;
      const p = progressRef.current;
      if (!reducedMotion) t += 0.016;

      ctx.clearRect(0, 0, w, h);

      // Sunlit Daylight Botanical Background
      const bgGrad = ctx.createRadialGradient(w * 0.5, h * 0.45, w * 0.05, w * 0.5, h * 0.5, w * 0.78);
      if (p < 0.25) {
        bgGrad.addColorStop(0, '#FEF3C7');
        bgGrad.addColorStop(0.55, '#ECFDF5');
        bgGrad.addColorStop(1, '#DCFCE7');
      } else if (p < 0.55) {
        bgGrad.addColorStop(0, '#D1FAE5');
        bgGrad.addColorStop(0.55, '#ECFDF5');
        bgGrad.addColorStop(1, '#E0F2FE');
      } else if (p < 0.8) {
        bgGrad.addColorStop(0, '#E0F2FE');
        bgGrad.addColorStop(0.55, '#ECFDF5');
        bgGrad.addColorStop(1, '#D1FAE5');
      } else {
        bgGrad.addColorStop(0, '#FEF08A');
        bgGrad.addColorStop(0.55, '#DCFCE7');
        bgGrad.addColorStop(1, '#BBF7D0');
      }
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      const cx = w * 0.5;
      const cy = h * 0.5;
      const baseR = Math.min(w, h) * 0.28;

      // Soft botanical concentric rings
      for (let ring = 0; ring < 3; ring++) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate((p * Math.PI * 1.4) * (ring % 2 === 0 ? 1 : -1) + t * 0.12 * (ring + 1));
        ctx.beginPath();
        ctx.setLineDash([12 + ring * 5, 10 + ring * 4]);
        ctx.strokeStyle =
          ring === 0
            ? 'rgba(21, 128, 61, 0.35)'
            : ring === 1
            ? 'rgba(2, 132, 199, 0.28)'
            : 'rgba(217, 119, 6, 0.32)';
        ctx.lineWidth = 2;
        ctx.arc(0, 0, baseR * (0.78 + ring * 0.24), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Healthy Green Leaf Illustration
      ctx.save();
      ctx.translate(cx, cy);
      const leafScale = 0.96 + Math.sin(p * Math.PI) * 0.1;
      ctx.scale(leafScale, leafScale);

      ctx.beginPath();
      ctx.moveTo(0, -baseR * 0.72);
      ctx.bezierCurveTo(baseR * 0.65, -baseR * 0.35, baseR * 0.58, baseR * 0.42, 0, baseR * 0.74);
      ctx.bezierCurveTo(-baseR * 0.58, baseR * 0.42, -baseR * 0.65, -baseR * 0.35, 0, -baseR * 0.72);
      ctx.closePath();

      ctx.fillStyle = p > 0.65 ? '#16A34A' : '#22C55E';
      ctx.fill();
      ctx.strokeStyle = '#14532D';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // Leaf veins
      ctx.beginPath();
      ctx.moveTo(0, -baseR * 0.62);
      ctx.lineTo(0, baseR * 0.68);
      for (let v = -2; v <= 2; v++) {
        const vy = v * baseR * 0.18;
        ctx.moveTo(0, vy);
        ctx.lineTo(baseR * 0.28, vy - baseR * 0.14);
        ctx.moveTo(0, vy);
        ctx.lineTo(-baseR * 0.28, vy - baseR * 0.14);
      }
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Pest hotspots appear in Stage 1 and clear as protection activates
      if (p < 0.45) {
        const alpha = Math.max(0, 1 - p / 0.45);
        const spots = [
          [-baseR * 0.16, -baseR * 0.12],
          [baseR * 0.18, baseR * 0.08],
          [-baseR * 0.08, baseR * 0.24],
        ];
        for (const [sx, sy] of spots) {
          ctx.beginPath();
          ctx.arc(sx, sy, baseR * 0.08, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(220, 38, 38, ${alpha * 0.85})`;
          ctx.fill();
          ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      }
      ctx.restore();

      // Micro-droplet spray mist in Stage 2 & 3
      if (p >= 0.2 && p <= 0.85) {
        const mistAlpha = Math.sin(((p - 0.2) / 0.65) * Math.PI) * 0.8;
        for (const pt of particles) {
          const px = ((pt.x + t * 0.05 * pt.speed) % 1) * w;
          const py = ((pt.y + t * 0.08 * pt.speed) % 1) * h;
          ctx.beginPath();
          ctx.arc(px, py, pt.r * dpr * 0.55, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(2, 132, 199, ${mistAlpha * 0.45})`;
          ctx.fill();
        }
      }

      // Golden Harvest Protection Halo in Stage 4
      if (p > 0.7) {
        const shieldAlpha = Math.min(1, (p - 0.7) / 0.25);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.beginPath();
        ctx.arc(0, 0, baseR * 0.92, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(217, 119, 6, ${shieldAlpha * 0.85})`;
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.restore();
      }

      // Clean Step Badge Overlay
      ctx.fillStyle = 'rgba(20, 83, 45, 0.9)';
      ctx.font = `700 ${Math.round(12 * dpr)}px "JetBrains Mono", monospace`;
      ctx.fillText(`STEP 0${activeStage + 1} / 04`, 16 * dpr, 24 * dpr);

      if (!reducedMotion) {
        rafId = requestAnimationFrame(draw);
      }
    };

    draw();
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [activeStage, reducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      className="h-full w-full rounded-2xl border border-emerald-900/15 shadow-inner"
      aria-label="Interactive crop protection visual guide"
    />
  );
}
