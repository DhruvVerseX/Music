"use client";

import { useEffect, useMemo, useState } from "react";
import { MusicTile, type MusicTileState } from "@/components/tiles/MusicTile";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { motion, AnimatePresence } from "framer-motion";

type GridState = {
  tiles: MusicTileState[];
};

const DEFAULT_TILES: MusicTileState[] = Array.from({ length: 8 }).map((_, i) => ({
  id: `tile-${i + 1}`,
  filename: null,
  duration: 0,
  volume: 0.8,
  muted: false,
  pan: 0,
  playbackRate: 1,
  solo: false,
  lastPosition: 0,
  autoplay: false
}));

export default function Page(): JSX.Element {
  const [grid, setGrid] = useLocalStorage<GridState>("music-grid-v1", { tiles: DEFAULT_TILES });
  const [soloedTileId, setSoloedTileId] = useState<string | null>(null);
  const [playRequest, setPlayRequest] = useState<{ id: string; ts: number } | null>(null);

  const handleUpdate = (tile: MusicTileState): void => {
    setGrid(prev => ({ tiles: prev.tiles.map(t => (t.id === tile.id ? tile : t)) }));
  };

  const handleSolo = (tileId: string | null): void => {
    setSoloedTileId(tileId);
    setGrid(prev => ({
      tiles: prev.tiles.map(t => ({
        ...t,
        solo: tileId !== null ? t.id === tileId : false
      }))
    }));
  };

  const allMutedBySolo = useMemo(() => new Set(grid.tiles.filter(t => soloedTileId !== null && t.id !== soloedTileId).map(t => t.id)), [grid.tiles, soloedTileId]);

  useEffect(() => {
    // Ensure grid has at least 8 tiles
    if (grid.tiles.length < 8) {
      const extra = Array.from({ length: 8 - grid.tiles.length }).map((_, i): MusicTileState => ({
          id: `tile-${grid.tiles.length + i + 1}`,
          filename: null,
          duration: 0,
          volume: 0.8,
          muted: false,
          pan: 0,
          playbackRate: 1,
          solo: false,
          lastPosition: 0,
          autoplay: false
      }));
      setGrid({ tiles: [...grid.tiles, ...extra] });
    }
  }, [grid.tiles.length, setGrid]);

  return (
    <main className="min-h-screen p-4 md:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl flex flex-col gap-6">
        <header className="flex items-center justify-between">
          <h1 className="text-xl md:text-2xl font-semibold">Music Tiles</h1>
          <ThemeToggle />
        </header>

        <section aria-label="Music tiles" className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-5 content-start">
          <AnimatePresence>
            {grid.tiles.map(tile => (
              <motion.div key={tile.id} layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
                <MusicTile
                        state={tile}
                        onChange={handleUpdate}
                        isMutedBySolo={soloedTileId !== null && allMutedBySolo.has(tile.id)}
                        playRequest={playRequest}
                        onAutoPlayNext={(fromId) => {
                          const currentIndex = grid.tiles.findIndex(t => t.id === fromId);
                          if (currentIndex === -1) return;
                          const total = grid.tiles.length;
                          for (let step = 1; step <= total; step += 1) {
                            const nextIndex: number = (currentIndex + step) % total;
                            const candidate = grid.tiles[nextIndex];

                            // Error checking: Ensure candidate is defined and has a non-null filename
                            if (typeof candidate !== "undefined" && candidate.filename !== null) {
                              setPlayRequest({ id: candidate.id, ts: Date.now() });
                              break;
                            }
                          // Properly close the for loop and the onAutoPlayNext function with error checking and comments
                          }
                        }}
                />
              </motion.div>
            ))}
          </AnimatePresence>
        </section>
      </div>
    </main>
  );
}


