import React, { useEffect, useRef } from 'react';

interface AmbientBackgroundProps {
  intensity?: 'calm' | 'moderate' | 'severe';
}

export const AmbientBackground: React.FC<AmbientBackgroundProps> = ({
  intensity = 'calm',
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };

    window.addEventListener('resize', handleResize);

    // Particle count & velocity based on solar storm intensity
    const particleCount = intensity === 'severe' ? 90 : intensity === 'moderate' ? 60 : 38;
    const speedMultiplier = intensity === 'severe' ? 2.2 : intensity === 'moderate' ? 1.4 : 0.7;

    const particles: Array<{
      x: number;
      y: number;
      radius: number;
      vx: number;
      vy: number;
      alpha: number;
      hue: number;
    }> = [];

    const baseHue = intensity === 'severe' ? 345 : intensity === 'moderate' ? 38 : 158;

    for (let i = 0; i < particleCount; i++) {
      particles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        radius: Math.random() * 2.2 + 0.6,
        vx: (Math.random() - 0.2) * 0.45 * speedMultiplier,
        vy: (Math.random() * 0.4 + 0.1) * speedMultiplier,
        alpha: Math.random() * 0.6 + 0.2,
        hue: baseHue + (Math.random() * 30 - 15),
      });
    }

    let tick = 0;

    const render = () => {
      tick++;
      ctx.clearRect(0, 0, width, height);

      // Draw subtle ionospheric field lines across top
      const gradient = ctx.createLinearGradient(0, 0, width, height * 0.6);
      if (intensity === 'severe') {
        gradient.addColorStop(0, 'rgba(244, 63, 94, 0.08)');
        gradient.addColorStop(0.5, 'rgba(245, 158, 11, 0.04)');
        gradient.addColorStop(1, 'transparent');
      } else if (intensity === 'moderate') {
        gradient.addColorStop(0, 'rgba(245, 158, 11, 0.07)');
        gradient.addColorStop(0.5, 'rgba(16, 185, 129, 0.04)');
        gradient.addColorStop(1, 'transparent');
      } else {
        gradient.addColorStop(0, 'rgba(16, 185, 129, 0.06)');
        gradient.addColorStop(0.5, 'rgba(6, 182, 212, 0.03)');
        gradient.addColorStop(1, 'transparent');
      }

      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, width, height);

      // Render cosmic particles
      particles.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;

        // Wrap around borders
        if (p.x > width) p.x = 0;
        if (p.x < 0) p.x = width;
        if (p.y > height) p.y = 0;

        // Subtle shimmer
        const shimmerAlpha = p.alpha * (0.8 + 0.2 * Math.sin(tick * 0.04 + p.x));

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = `hsla(${p.hue}, 85%, 60%, ${shimmerAlpha})`;
        ctx.fill();

        // Extra soft glow for larger particles
        if (p.radius > 1.8) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius * 2.8, 0, Math.PI * 2);
          ctx.fillStyle = `hsla(${p.hue}, 90%, 65%, ${shimmerAlpha * 0.25})`;
          ctx.fill();
        }
      });

      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', handleResize);
    };
  }, [intensity]);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 pointer-events-none z-0 opacity-80 transition-opacity duration-1000"
      aria-hidden="true"
    />
  );
};
