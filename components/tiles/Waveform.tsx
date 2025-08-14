"use client";

import { useEffect, useRef } from "react";

type WaveformProps = {
  buffer: AudioBuffer | null;
  progress: number; // 0..1
};

export function Waveform({ buffer, progress }: WaveformProps): JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas === null) return;
    const ctx = canvas.getContext("2d");
    if (ctx === null) return;

    const dpr = window.devicePixelRatio || 1;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.scale(dpr, dpr);

    ctx.clearRect(0, 0, width, height);

    // Background
    ctx.fillStyle = "#0f172a"; // slate-900
    ctx.fillRect(0, 0, width, height);

    if (buffer !== null) {
      const channel = buffer.getChannelData(0);
      const step = Math.max(1, Math.ceil(channel.length / Math.max(1, width)));
      const amp = height / 2;
      ctx.strokeStyle = "#94a3b8"; // slate-400
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i < width; i += 1) {
        let min = 1.0;
        let max = -1.0;
        for (let j = 0; j < step; j += 1) {
          const datum = channel[(i * step) + j] ?? 0;
          if (datum < min) min = datum;
          if (datum > max) max = datum;
        }
        ctx.moveTo(i, (1 + min) * amp);
        ctx.lineTo(i, (1 + max) * amp);
      }
      ctx.stroke();

      // Progress overlay
      ctx.fillStyle = "rgba(124, 58, 237, 0.45)"; // brand alpha
      ctx.fillRect(0, 0, Math.round(width * progress), height);
    }
  }, [buffer, progress]);

  return (
    <canvas ref={canvasRef} className="w-full h-full" aria-hidden="true" />
  );
}


