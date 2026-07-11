import { useCallback, useEffect, useRef, useState } from "react";
import { generateLocalFragments } from "@/lib/poetry.local";
import { TextCarrier, TEXT_VARIANTS, type TextVariant, createElement, type CanvasElement, type ElementKind } from "./Canvas";
import { loadPreset } from "@/lib/work-storage";

type FallingPiece = {
  id: string;
  word: string;
  variant: TextVariant;
  fontFamily: "serif" | "hand";
  startX: number; // vw percentage
  drift: number; // px horizontal drift
  rotation: number; // deg
  scale: number;
  duration: number; // seconds
  /** 沉底阶段：碎片到达底部后进入"沉没"状态 */
  sinking?: boolean;
};

// ─── 三档减速配置 ──────────────────────────────
interface TierConfig {
  maxPieces: number;    // 屏幕同时最大碎片数
  spawnMin: number;     // 最小生成间隔 ms
  spawnMax: number;     // 最大生成间隔 ms
}

function getTier(placedCount: number): TierConfig {
  if (placedCount >= 20) return { maxPieces: 4, spawnMin: 3500, spawnMax: 6000 };
  if (placedCount >= 14) return { maxPieces: 7, spawnMin: 2000, spawnMax: 4000 };
  if (placedCount >= 8)  return { maxPieces: 10, spawnMin: 1200, spawnMax: 2800 };
  return { maxPieces: 14, spawnMin: 800, spawnMax: 2000 }; // 默认档
}

const COOLDOWN_MS = 25_000;

function shuffle<T>(arr: T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** 生成大词库：多次调用碎片生成器并去重，保证 80-120 个不重复的词 */
function buildLargePool(): string[] {
  const p = loadPreset();
  const allWords = new Set<string>();
  for (let i = 0; i < 3; i++) {
    for (const w of generateLocalFragments(p)) {
      if (w && w.trim()) allWords.add(w.trim());
    }
  }
  return shuffle([...allWords]);
}

let idCounter = 0;

export function FallingFragments({
  placedCount,
  active = true,
  onPinToCanvas,        // 点击碎片时回调：将碎片固定到画布上
}: {
  placedCount?: number;
  active?: boolean;
  onPinToCanvas?: (element: CanvasElement) => void;
}) {
  const [pieces, setPieces] = useState<FallingPiece[]>([]);
  const [poolReady, setPoolReady] = useState(false);
  const bigPoolRef = useRef<string[]>([]);
  const onScreenRef = useRef<Set<string>>(new Set());
  const cooldownRef = useRef<Map<number, string>>(new Map());

  // 当前生效的档位（缓存避免频繁重建）
  const tierRef = useRef<TierConfig>(getTier(placedCount ?? 0));

  // 同步外部 placedCount 到内部档位
  useEffect(() => {
    tierRef.current = getTier(placedCount ?? 0);
  }, [placedCount]);

  // 停止飘落时清空碎片
  useEffect(() => {
    if (!active) setPieces([]);
  }, [active]);

  // 初始化词库
  useEffect(() => {
    const pool = buildLargePool();
    bigPoolRef.current = pool;
    setPoolReady(true);

    const interval = setInterval(() => {
      const now = Date.now();
      for (const [ts, word] of cooldownRef.current) {
        if (now > ts) cooldownRef.current.delete(ts);
      }
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  // 定时生成新碎片（根据当前档位调整速度和上限）——仅 active 时生成
  useEffect(() => {
    if (!poolReady || !bigPoolRef.current.length || !active) return;

    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;

    const pickWord = (): string | null => {
      const pool = bigPoolRef.current;
      const now = Date.now();

      const coolWords = new Set(cooldownRef.current.values());
      const tier1 = pool.filter((w) => !onScreenRef.current.has(w) && !coolWords.has(w));
      if (tier1.length > 0) {
        return tier1[Math.floor(Math.random() * Math.min(tier1.length, 8))];
      }

      const tier2 = pool.filter((w) => !onScreenRef.current.has(w));
      if (tier2.length > 0) {
        return tier2[Math.floor(Math.random() * Math.min(tier2.length, 4))];
      }

      return pool[Math.floor(Math.random() * pool.length)];
    };

    const spawn = () => {
      if (stopped) return;

      const tier = tierRef.current;

      setPieces((prev) => {
        if (prev.length >= tier.maxPieces) return prev;
        const word = pickWord();
        if (!word) return prev;

        onScreenRef.current.add(word);
        const variant = TEXT_VARIANTS[Math.floor(Math.random() * TEXT_VARIANTS.length)];
        const fontFamily: "serif" | "hand" =
          variant === "grid-note" || variant === "blue-washi" ? "hand" : "serif";

        // 总时长 = 下落时间 + 沉底时间（沉底约占最后 30%）
        const fallDuration = 9 + Math.random() * 8;   // 9-17s 下落
        const sinkDuration = 3 + Math.random() * 3;    // 3-6s 沉底消失

        // 碎片变大：基础 scale 从 0.52-0.8 提高到 0.85-1.15，让人能看清
        const piece: FallingPiece = {
          id: `fall-${++idCounter}`,
          word,
          variant,
          fontFamily,
          startX: 3 + Math.random() * 94,
          drift: (Math.random() - 0.5) * 140,
          rotation: (Math.random() - 0.5) * 18,
          scale: 0.85 + Math.random() * 0.3,
          duration: fallDuration + sinkDuration,
        };
        return [...prev, piece];
      });

      const { spawnMin, spawnMax } = tierRef.current;
      timer = setTimeout(spawn, spawnMin + Math.random() * (spawnMax - spawnMin));
    };

    // 初始快速生成几个
    for (let i = 0; i < 5; i++) {
      setTimeout(spawn, i * 250);
    }
    timer = setTimeout(spawn, 1500);

    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [poolReady]);

  const removePiece = useCallback((id: string, word: string) => {
    onScreenRef.current.delete(word);
    cooldownRef.current.set(Date.now() + COOLDOWN_MS, word);
    setPieces((prev) => prev.filter((p) => p.id !== id));
  }, []);

  // 当 maxPieces 因档位降低而需要移除多余碎片时，标记最老的为沉底状态
  useEffect(() => {
    const tier = tierRef.current;
    setPieces((prev) => {
      if (prev.length <= tier.maxPieces) return prev;
      return prev.slice(0, tier.maxPieces);
    });
  }, [placedCount]);

  return (
    <div
      className="pointer-events-none fixed inset-0 z-30 overflow-hidden"
      style={{ contain: "strict" }}
    >
      {/* 三阶段动画：下落 → 沉底 → 消失 */}
      <style>{`
        @keyframes fall-sink {
          /* 阶段 1：从顶部飘落 (0% → 70%) */
          0% {
            transform: translateY(-80px) translateX(0) rotate(var(--rot)) scale(var(--s-start));
            opacity: 0;
          }
          4% {
            opacity: 0.88;
            transform: translateY(calc(var(--fall-dist) * 0.04)) translateX(calc(var(--drift) * 0.04)) rotate(var(--rot)) scale(var(--s-start));
          }

          /* 阶段 2：接近底部开始沉底 (70% → 85%) — 保持较大尺寸 */
          70% {
            opacity: 0.85;
            transform: translateY(calc(var(--fall-dist) * 0.7)) translateX(calc(var(--drift) * 0.7))
                       rotate(calc(var(--rot) + 6deg)) scale(var(--s-mid));
          }
          78% {
            opacity: 0.6;
            transform: translateY(calc(var(--fall-dist) * 0.82)) translateX(calc(var(--drift) * 0.82))
                       rotate(calc(var(--rot) + 10deg)) scale(calc(var(--s-mid) * 0.75));
          }

          /* 阶段 3：沉到底部，透明+缩小直到消失 (85% → 100%) */
          88% {
            opacity: 0.25;
            transform: translateY(calc(var(--fall-dist) * 0.92)) translateX(calc(var(--drift) * 0.92))
                       rotate(calc(var(--rot) + 14deg)) scale(0.25);
          }
          95% {
            opacity: 0.05;
            transform: translateY(calc(var(--fall-dist))) translateX(calc(var(--drift)))
                       rotate(calc(var(--rot) + 18deg)) scale(0.08);
          }
          100% {
            opacity: 0;
            transform: translateY(calc(var(--fall-dist) + 40px)) translateX(calc(var(--drift) + var(--sink-drift)))
                       rotate(calc(var(--rot) + 22deg)) scale(0);
          }
        }
        @keyframes sway {
          0%, 100% { margin-left: 0; }
          50% { margin-left: var(--sway-amt); }
        }
      `}</style>
      {pieces.map((p) => (
        <FallingPiece
          key={p.id}
          piece={p}
          onRemove={removePiece}
          onPinToCanvas={onPinToCanvas}
        />
      ))}
    </div>
  );
}

function FallingPiece({
  piece,
  onRemove,
  onPinToCanvas,
}: {
  piece: FallingPiece;
  onRemove: (id: string, word: string) => void;
  onPinToCanvas?: (element: CanvasElement) => void;
}) {
  const [dragging, setDragging] = useState(false);

  const handleDragStart = (e: React.DragEvent) => {
    setDragging(true);
    e.dataTransfer.effectAllowed = "copy";
    e.dataTransfer.setData(
      "application/x-collage",
      JSON.stringify({
        kind: "text",
        variant: piece.variant,
        content: piece.word,
        fontFamily: piece.fontFamily,
      }),
    );
  };

  const handleDragEnd = (e: React.DragEvent) => {
    setDragging(false);
    if (e.dataTransfer.dropEffect === "copy") {
      onRemove(piece.id, piece.word);
    }
  };

  const handleAnimationEnd = () => {
    onRemove(piece.id, piece.word);
  };

  // 点击碎片：固定为画布元素
  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!onPinToCanvas) return;
    
    // 计算点击位置作为画布坐标（基于视口位置）
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;

    const element = createElement({
      kind: "text" as ElementKind,
      variant: piece.variant,
      content: piece.word,
      fontFamily: piece.fontFamily,
      x,
      y,
      rotation: (Math.random() - 0.5) * 6,
    });

    onPinToCanvas(element);
    onRemove(piece.id, piece.word);
  };

  // 计算下落距离（总视口高度 + 一点余量让碎片能沉到屏幕外）
  const fallDist = typeof window !== "undefined" ? window.innerHeight : 900;
  const sStart = piece.scale;
  const sMid = piece.scale * 0.8;  // 沉底前保持较大尺寸（80%），不再急剧缩小
  const sinkDrift = (Math.random() - 0.5) * 60;

  return (
    <div
      className="pointer-events-auto absolute"
      style={
        {
          left: `${piece.startX}vw`,
          top: 0,
          "--rot": `${piece.rotation}deg`,
          "--drift": `${piece.drift}px`,
          "--sway-amt": `${piece.drift * 0.3}px`,
          "--fall-dist": `${fallDist}px`,
          "--s-start": sStart,
          "--s-mid": sMid,
          "--sink-drift": `${sinkDrift}px`,
          animation: `fall-sink ${piece.duration}s linear forwards, sway ${piece.duration / 3}s ease-in-out infinite`,
          opacity: dragging ? 0 : undefined,
          cursor: "grab",
        } as React.CSSProperties
      }
      draggable
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onAnimationEnd={handleAnimationEnd}
      onClick={handleClick}
      title={`点击固定「${piece.word}」或拖拽到画布`}
    >
      <div
        style={{
          transform: `scale(${piece.scale})`,
          transformOrigin: "center",
          filter: "drop-shadow(0 2px 6px oklch(0 0 0 / 0.12))",
        }}
      >
        <TextCarrier
          el={{
            id: "",
            kind: "text",
            variant: piece.variant,
            content: piece.word,
            x: 0,
            y: 0,
            rotation: 0,
            scale: 1,
            z: 0,
            fontFamily: piece.fontFamily,
          }}
        />
      </div>
    </div>
  );
}
