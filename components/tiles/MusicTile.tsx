// Re-implement tile in root
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { useKeyboardShortcuts } from "@/hooks/useKeyboardShortcuts";
import { createTileNodes, decodeFileToBuffer, useSharedAudioContext } from "@/hooks/useAudioEngine";
import { loadAudioData, saveAudioData, deleteAudioData } from "@/utils/idb";
import Image from "next/image";

export type MusicTileState = {
  id: string;
  filename: string | null;
  duration: number;
  volume: number;
  muted: boolean;
  pan: number; // -1..+1
  playbackRate: number;
  solo: boolean;
  lastPosition: number; // seconds
  autoplay: boolean;
};

type MusicTileProps = {
  state: MusicTileState;
  onChange: (state: MusicTileState) => void;
  isMutedBySolo: boolean;
  playRequest?: { id: string; ts: number } | null;
  onAutoPlayNext?: (fromId: string) => void;
};

/**
 * MusicTile component for audio playback controls.
 * Handles audio context, tile node creation, and buffer state.
 * @param {MusicTileProps} props - The properties for the music tile.
 * @returns {JSX.Element} The rendered music tile component.
 */
export function MusicTile({
  state,
  onChange,
  isMutedBySolo,
  playRequest = null,
  onAutoPlayNext
}: MusicTileProps): JSX.Element {
  // Get shared audio context and EQ nodes
  const { context, eq } = useSharedAudioContext();

  // State for the audio buffer, initially null
  const [buffer, setBuffer] = useState<AudioBuffer | null>(null);

  // minimal tile: only playback controls
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [position, setPosition] = useState<number>(state.lastPosition);
  const startedAtRef = useRef<number>(0);

  // Create tile nodes only when context is available (client-side)
  const tile = useRef<ReturnType<typeof createTileNodes> | null>(null);

  // Initialize tile nodes when context becomes available
  useEffect(() => {
    if (context !== null && tile.current === null) {
      tile.current = createTileNodes(context);
    }
  }, [context]);

  // Track if output is connected
  const outputConnected = useRef<boolean>(false);

  useEffect(() => {
    if (context === null || eq === null || tile.current === null) return;
    if (!outputConnected.current) {
      // Connect tile to mixer EQ input client-side
      tile.current.output.connect(eq.low);
      outputConnected.current = true;
    }
  }, [context, eq]);

  useEffect(() => {
    if (tile.current === null) return;
    tile.current.gain.gain.value = state.muted || isMutedBySolo ? 0 : state.volume;
  }, [isMutedBySolo, state.muted, state.volume]);

  useEffect(() => {
    if (tile.current === null) return;
    tile.current.panner.pan.value = state.pan;
  }, [state.pan]);

  const playFrom = (when: number) => {
    if (buffer === null || context === null || tile.current === null) return;
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = state.playbackRate;
    source.connect(tile.current.gain);
    tile.current.source = source;
    startedAtRef.current = context.currentTime - when;
    try {
      source.start(0, when);
      setIsPlaying(true);
    } catch {
      // ignore invalid state
    }
  };

  const stop = () => {
    if (tile.current === null || tile.current.source === null) return;
    try {
      tile.current.source.stop();
    } catch {
      // already stopped
    }
    tile.current.source.disconnect();
    tile.current.source = null;
    setIsPlaying(false);
  };

  useEffect(() => {
    if (!isPlaying || context === null) return;
    const id = setInterval(() => {
      const elapsed = (context.currentTime - startedAtRef.current) * state.playbackRate;
      setPosition(elapsed);
      if (buffer !== null && elapsed >= buffer.duration) {
        stop();
        setPosition(0);
        if (state.autoplay && onAutoPlayNext !== undefined) {
          onAutoPlayNext(state.id);
        }
      }
    }, 100);
    return () => clearInterval(id);
  }, [buffer, context, isPlaying, state.autoplay, state.id, state.playbackRate, onAutoPlayNext]);

  const togglePlay = () => {
    if (buffer === null) {
      inputRef.current?.click();
      return;
    }
    if (isPlaying) {
      stop();
      onChange({ ...state, lastPosition: Math.min(position, state.duration) });
    } else {
      playFrom(position);
    }
  };

	// Seek to a specific time in seconds
	const handleSeek = (seconds: number): void => {
		if (buffer === null) return;
		const duration = buffer.duration;
		const clamped = Math.max(0, Math.min(seconds, duration));
		const wasPlaying = isPlaying;
		stop();
		setPosition(clamped);
		onChange({ ...state, lastPosition: clamped });
		if (wasPlaying) {
			playFrom(clamped);
		}
	};

  // no seeking/UI here; tile is playback only

  const onDrop = async (files: FileList | null) => {
    if (files === null || files.length === 0) return;
    const file = files.item(0);
    if (file === null || !file.type.startsWith("audio/")) {
      return;
    }
    try {
      // Ensure context is not null before proceeding
      if (context === null) {
        throw new Error("AudioContext is not initialized.");
      }

      // Read the file as an ArrayBuffer
      const arrayBuffer: ArrayBuffer = await file.arrayBuffer();

      // Save the audio data to persistent storage
      await saveAudioData(state.id, arrayBuffer);

      // Decode the audio file to an AudioBuffer and get duration
      const decoded = await decodeFileToBuffer(context, file);

      // Type validation for decoded object
      if (
        typeof decoded !== "object" ||
        decoded === null ||
        !(decoded.buffer instanceof AudioBuffer) ||
        typeof decoded.duration !== "number"
      ) {
        throw new Error("Decoded audio data is invalid.");
      }

      // Set the decoded buffer in state
      setBuffer(decoded.buffer);

      // Update state with new filename, duration, and reset lastPosition
      onChange({
        ...state,
        filename: file.name,
        duration: decoded.duration,
        lastPosition: 0
      });

      // Reset playback position
      setPosition(0);
    } catch (error) {
      // ignore decode errors
    }
  };

  const tileRef = useRef<HTMLDivElement | null>(null);
  useKeyboardShortcuts({
    onTogglePlay: togglePlay,
    onToggleDark: () => {
      const root = document.documentElement;
      if (root.classList.contains("dark")) {
        root.classList.remove("dark");
        root.classList.add("light");
        window.localStorage.setItem("theme-v1", "light");
      } else {
        root.classList.add("dark");
        root.classList.remove("light");
        window.localStorage.setItem("theme-v1", "dark");
      }
    }
  }, tileRef);

  const inputRef = useRef<HTMLInputElement | null>(null);

  const hashString = (s: string): number => {
    let h = 0;
    for (let i = 0; i < s.length; i += 1) {
      h = ((h << 5) - h) + s.charCodeAt(i);
      h |= 0;
    }
    return Math.abs(h);
  };
  const hue = useMemo(() => {
    const key = state.filename ?? state.id;
    return hashString(key) % 360;
  }, [state.filename, state.id]);
  const tintStyle = useMemo(() => ({
    backgroundImage: `linear-gradient(135deg, hsla(${hue}, 85%, 60%, 0.14), hsla(${hue}, 85%, 45%, 0.06))`
  }), [hue]);

  // On mount, try to restore audio buffer from IndexedDB if filename exists but buffer is null
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      if (buffer !== null || context === null) return;
      if (state.filename === null) return;
      try {
        const data = await loadAudioData(state.id);
        if (data !== null) {
          const decoded = await context.decodeAudioData(data.slice(0));
          if (!cancelled) {
            setBuffer(decoded);
          }
        }
      } catch {
        // ignore restore errors
      }
    };
    load();
    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.id, state.filename, context]);

  // external play request handling
  const lastPlayTs = useRef<number>(0);
  useEffect(() => {
    if (playRequest === null) return;
    if (playRequest.id !== state.id) return;
    if (playRequest.ts <= lastPlayTs.current) return;
    lastPlayTs.current = playRequest.ts;
    setPosition(0);
    if (buffer !== null) {
      stop();
      playFrom(0);
    }
  }, [buffer, playRequest, state.id]);

  // Early return if context is not available (server-side rendering)
  if (typeof window === "undefined" || context === null) {
    return (
      <motion.div
        layout
        aria-label={state.filename ?? "Empty music tile"}
        className="tile relative group min-h-[320px] rounded-2xl border border-white/10 bg-white/5 backdrop-blur-xl hover:bg-white/10 transition-colors p-6 flex flex-col items-center justify-center gap-6"
        style={tintStyle}
      >
        <div
          className="relative h-40 w-40 md:h-44 md:w-44 rounded-full overflow-hidden border-2 shadow-inner"
          style={{ borderColor: `hsla(${hue},85%,55%,0.6)`, boxShadow: `inset 0 0 40px hsla(${hue},85%,50%,0.25)` }}
        >
          <Image src="/a.png" alt="Disc" fill sizes="176px" className="object-contain pointer-events-none select-none" />
        </div>
        <div className="w-full px-4 -mb-1 flex items-center justify-between gap-2">
          <p className="truncate text-xs text-white/80 max-w-[70%]">
            {state.filename ?? "No title"}
          </p>
          <span className="shrink-0 text-[10px] text-white/60">{state.duration > 0 ? `${state.duration.toFixed(1)}s` : ""}</span>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      layout
      aria-label={state.filename ?? "Empty music tile"}
      className="tile relative group min-h-[320px] rounded-2xl border border-white/10 bg-white/5 backdrop-blur-xl hover:bg-white/10 transition-colors p-6 flex flex-col items-center justify-center gap-6"
      onClick={togglePlay}
      onDragOver={e => { e.preventDefault(); }}
      onDrop={e => { e.preventDefault(); onDrop(e.dataTransfer.files); }}
      role="button"
      tabIndex={0}
      ref={tileRef}
      style={tintStyle}
    >
		<button
			aria-label="Upload audio"
			className="absolute top-3 right-3 inline-flex items-center justify-center rounded-full border px-2 py-2 text-xs shadow-md hover:bg-white/10"
			style={{ borderColor: `hsla(${hue},85%,60%,0.45)` }}
			onClick={e => { e.stopPropagation(); inputRef.current?.click(); }}
			title="Upload"
		>
			<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="currentColor" className="text-white/80">
				<path d="M12 3a1 1 0 0 1 1 1v7h3l-4 4-4-4h3V4a1 1 0 0 1 1-1z"/>
				<path d="M5 15a1 1 0 0 0-1 1v2a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3v-2a1 1 0 1 0-2 0v2a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1v-2a1 1 0 0 0-1-1z"/>
			</svg>
		</button>
		<input
        ref={inputRef}
        type="file"
        accept="audio/*"
        className="hidden"
        onChange={e => onDrop(e.target.files)}
      />

		<div
			className={"relative h-40 w-40 md:h-44 md:w-44 rounded-full overflow-hidden border-2 shadow-inner " + (isPlaying ? "animate-[spin_3s_linear_infinite]" : "")}
			style={{ borderColor: `hsla(${hue},85%,55%,0.6)`, boxShadow: `inset 0 0 40px hsla(${hue},85%,50%,0.25)` }}
		>
			<Image src="/a.png" alt="Disc" fill sizes="176px" className="object-contain pointer-events-none select-none" />
		</div>

		{/* Seek bar */}
		<div className="w-full max-w-xs">
			<input
				className="slider"
				type="range"
				aria-label="Seek"
				min={0}
				max={buffer?.duration ?? state.duration}
				step={0.01}
				value={Math.min(position, buffer?.duration ?? state.duration)}
				onClick={e => e.stopPropagation()}
				onChange={e => handleSeek(Number(e.target.value))}
				disabled={buffer === null}
			/>
		</div>
		<div className="flex items-center gap-3">
        <button
          className="inline-flex items-center justify-center rounded-full border px-4 py-2 text-sm shadow-md"
          style={{ backgroundColor: `hsla(${hue},85%,50%,0.2)`, borderColor: `hsla(${hue},85%,60%,0.45)` }}
          aria-pressed={isPlaying}
          onClick={e => { e.stopPropagation(); togglePlay(); }}
        >{isPlaying ? "Pause" : "Play"}</button>
        <div className="inline-flex items-center gap-1">
          <button
            className="inline-flex items-center justify-center rounded-full border px-3 py-2 text-sm shadow-md"
            style={{ backgroundColor: `hsla(${hue},85%,50%,0.15)`, borderColor: `hsla(${hue},85%,60%,0.35)` }}
            aria-label="Volume down"
            onClick={e => { e.stopPropagation(); onChange({ ...state, volume: Math.max(0, Math.min(1, state.volume - 0.05)) }); }}
          >-</button>
          <button
            className="inline-flex items-center justify-center rounded-full border px-3 py-2 text-sm shadow-md"
            style={{ backgroundColor: `hsla(${hue},85%,50%,0.15)`, borderColor: `hsla(${hue},85%,60%,0.35)` }}
            aria-label="Volume up"
            onClick={e => { e.stopPropagation(); onChange({ ...state, volume: Math.max(0, Math.min(1, state.volume + 0.05)) }); }}
          >+</button>
        </div>
        <button
          className={"inline-flex items-center justify-center rounded-full border px-3 py-2 text-sm shadow-md " + (state.autoplay ? "bg-white/20" : "")}
          style={{ borderColor: `hsla(${hue},85%,60%,0.45)` }}
          aria-pressed={state.autoplay}
          onClick={e => { e.stopPropagation(); onChange({ ...state, autoplay: !state.autoplay }); }}
        >Autoplay</button>
      </div>

		<div className="w-full px-4 -mb-1 flex items-center justify-between gap-2">
			<p className="truncate text-xs text-white/80 max-w-[70%]">
				{state.filename ?? "No title"}
			</p>
			<span className="shrink-0 text-[10px] text-white/60">{state.duration > 0 ? `${state.duration.toFixed(1)}s` : ""}</span>
		</div>
    </motion.div>
  );
}


