"use client";

import { useMemo, useRef, useState, useEffect } from "react";

export type TileAudioNodes = {
  source: AudioBufferSourceNode | null;
  gain: GainNode;
  panner: StereoPannerNode;
};

export type MixerNodes = {
  context: AudioContext | null;
  masterGain: GainNode | null;
  analyser: AnalyserNode | null;
  eq: {
    low: BiquadFilterNode;
    mid: BiquadFilterNode;
    high: BiquadFilterNode;
  } | null;
};

export type LoadedAudio = {
  buffer: AudioBuffer;
  duration: number;
};

export type CreateTileNodeResult = TileAudioNodes & { output: GainNode };

export function useSharedAudioContext(): MixerNodes {
  const ctxRef = useRef<AudioContext | null>(null);
  const masterGainRef = useRef<GainNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const eqRef = useRef<MixerNodes["eq"] | null>(null);

  if (typeof window !== "undefined" && ctxRef.current === null) {
    const AudioContextCtor: typeof AudioContext | undefined = (window as { AudioContext?: typeof AudioContext }).AudioContext ?? undefined;
    const WebkitAudioContextCtor: typeof AudioContext | undefined = (window as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext ?? undefined;
    const Ctor = AudioContextCtor ?? WebkitAudioContextCtor;
    if (Ctor === undefined) {
      throw new Error("Web Audio API not supported in this browser");
    }
    const ctx = new Ctor();
    const masterGain = ctx.createGain();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;

    const low = ctx.createBiquadFilter();
    low.type = "lowshelf";
    low.frequency.value = 200;

    const mid = ctx.createBiquadFilter();
    mid.type = "peaking";
    mid.frequency.value = 1000;
    mid.Q.value = 1;

    const high = ctx.createBiquadFilter();
    high.type = "highshelf";
    high.frequency.value = 3500;

    // Chain: sum -> low -> mid -> high -> master -> analyser -> destination
    low.connect(mid);
    mid.connect(high);
    high.connect(masterGain);
    masterGain.connect(analyser);
    analyser.connect(ctx.destination);

    ctxRef.current = ctx;
    masterGainRef.current = masterGain;
    analyserRef.current = analyser;
    eqRef.current = { low, mid, high };
  }

  return useMemo(() => ({
    context: ctxRef.current,
    masterGain: masterGainRef.current,
    analyser: analyserRef.current,
    eq: eqRef.current
  }), []);
}

export function createTileNodes(ctx: AudioContext): CreateTileNodeResult {
  const gain = ctx.createGain();
  const panner = ctx.createStereoPanner();
  const output = ctx.createGain();
  gain.connect(panner);
  panner.connect(output);
  return { source: null, gain, panner, output };
}

export async function decodeFileToBuffer(ctx: AudioContext, file: File): Promise<LoadedAudio> {
  const arrayBuffer = await file.arrayBuffer();
  const buffer = await ctx.decodeAudioData(arrayBuffer);
  return { buffer, duration: buffer.duration };
}

export function useAnalyser(analyser: AnalyserNode | null): { getRms: () => number } {
  // Use an ArrayBuffer-backed Float32Array to satisfy lib.dom.d.ts generic signature
  type Float32ArrayArrayBuffer = Float32Array & { buffer: ArrayBuffer };
  const dataRef = useRef<Float32ArrayArrayBuffer | null>(null);
  if (dataRef.current === null) {
    const size = analyser !== null ? analyser.fftSize : 2048;
    const backing = new ArrayBuffer(size * 4);
    dataRef.current = new Float32Array(backing) as Float32ArrayArrayBuffer;
  }
  return {
    getRms: () => {
      const data = dataRef.current as Float32ArrayArrayBuffer;
      if (analyser === null) {
        return 0;
      }
      if (data.length !== analyser.fftSize) {
        const backing = new ArrayBuffer(analyser.fftSize * 4);
        dataRef.current = new Float32Array(backing) as Float32ArrayArrayBuffer;
      }
      const target = dataRef.current as Float32ArrayArrayBuffer;
      // Create a compatible Float32Array view from ArrayBuffer to satisfy lib.dom typing
      const view = new Float32Array(target.buffer, 0, target.length);
      analyser.getFloatTimeDomainData(view);
      let sum = 0;
      for (let i = 0; i < view.length; i += 1) {
        const v = view[i] ?? 0;
        sum += v * v;
      }
      const count = view.length > 0 ? view.length : 1;
      const rms = Math.sqrt(sum / count);
      return rms; // 0..1
    }
  };
}

export function useAudioClock(context: AudioContext | null): number {
  const [, setTick] = useState<number>(0);
  useEffect(() => {
    if (context === null) {
      return;
    }
    let raf = 0;
    let active = true;
    const loop = () => {
      if (!active) return;
      setTick(Date.now());
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      active = false;
      cancelAnimationFrame(raf);
    };
  }, [context]);
  return 0;
}

// cleanup stray re-export


