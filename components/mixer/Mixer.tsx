"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { useSharedAudioContext, useAnalyser } from "@/hooks/useAudioEngine";

type MixerProps = {
  soloedTileId: string | null;
};

type MixerState = {
  volume: number; // 0..1
  eq: {
    low: number; // -15..+15 dB
    mid: number; // -15..+15 dB
    high: number; // -15..+15 dB
  };
};

const DEFAULT_MIXER: MixerState = {
  volume: 0.9,
  eq: { low: 0, mid: 0, high: 0 }
};

export function Mixer({ soloedTileId }: MixerProps): JSX.Element {
  const { context, masterGain, analyser, eq } = useSharedAudioContext();
  const [state, setState] = useLocalStorage<MixerState>("mixer-v1", DEFAULT_MIXER);
  const { getRms } = useAnalyser(analyser ?? null);
  const [, setMeter] = useState<number>(0);

  useEffect(() => {
    if (masterGain !== null) {
      masterGain.gain.value = state.volume;
    }
  }, [masterGain, state.volume]);

  useEffect(() => {
    if (eq !== null) {
      eq.low.gain.value = state.eq.low;
      eq.mid.gain.value = state.eq.mid;
      eq.high.gain.value = state.eq.high;
    }
  }, [eq, state.eq.high, state.eq.low, state.eq.mid]);

  useEffect(() => {
    let raf = 0;
    let active = true;
    const loop = () => {
      if (!active) return;
      setMeter(getRms());
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      active = false;
      cancelAnimationFrame(raf);
    };
  }, [getRms]);

  const meterBar = useMemo(() => {
    const v = Math.min(1, getRms() * 2.5);
    return `${Math.round(v * 100)}%`;
  }, [getRms]);

  return (
    <div className="gradient-border">
      <div className="card p-4">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-3">
            <span className="text-xs uppercase tracking-wider text-white/60">Master</span>
            <input
              id="master-volume"
              className="slider w-40"
              type="range"
              aria-label="Master volume"
              min={0}
              max={1}
              step={0.01}
              value={state.volume}
              onChange={e => setState(s => ({ ...s, volume: Number(e.target.value) }))}
            />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs uppercase tracking-wider text-white/60">Bass</span>
            <input
              className="slider w-32"
              type="range"
              aria-label="Bass EQ"
              min={-15}
              max={15}
              step={0.1}
              value={state.eq.low}
              onChange={e => setState(s => ({ ...s, eq: { ...s.eq, low: Number(e.target.value) } }))}
            />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs uppercase tracking-wider text-white/60">Mid</span>
            <input
              className="slider w-32"
              type="range"
              aria-label="Mid EQ"
              min={-15}
              max={15}
              step={0.1}
              value={state.eq.mid}
              onChange={e => setState(s => ({ ...s, eq: { ...s.eq, mid: Number(e.target.value) } }))}
            />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs uppercase tracking-wider text-white/60">Treble</span>
            <input
              className="slider w-32"
              type="range"
              aria-label="Treble EQ"
              min={-15}
              max={15}
              step={0.1}
              value={state.eq.high}
              onChange={e => setState(s => ({ ...s, eq: { ...s.eq, high: Number(e.target.value) } }))}
            />
          </div>
          <div className="ml-auto flex items-center gap-3">
            <div className="meter-track" aria-label="Output level meter" role="meter">
              <div className="meter-fill" style={{ height: meterBar }} />
            </div>
          </div>
        </div>
        {soloedTileId !== null && (
          <p className="mt-2 text-xs text-white/60">Solo active on {soloedTileId}. Other tiles muted.</p>
        )}
      </div>
    </div>
  );
}

// shim removed


