import { useEffect, useState } from "react";
import { generateLocalFragments } from "@/lib/poetry.local";
import { TextCarrier, TEXT_VARIANTS, type TextVariant } from "./Canvas";
import { Button } from "@/components/ui/button";
import { RefreshCw, Sparkles } from "lucide-react";
import { loadPreset } from "@/lib/work-storage";

type Piece = { word: string; variant: TextVariant };

function shuffle<T>(arr: T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function initPieces(words: string[]): Piece[] {
  return shuffle(words).map((w) => ({
    word: w,
    // 样式等概率随机分配
    variant: TEXT_VARIANTS[Math.floor(Math.random() * TEXT_VARIANTS.length)],
  }));
}

export function AiFragments({ autoRun = false }: { autoRun?: boolean }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pieces, setPieces] = useState<Piece[] | null>(null);

  const run = async () => {
    setLoading(true);
    setError(null);
    try {
      const p = loadPreset();
      // 完全本地生成，加一点点延迟营造「挑选词语」的手感
      await new Promise((r) => setTimeout(r, 260));
      const words = generateLocalFragments(p);
      setPieces(initPieces(words));
    } catch (e) {
      setError(e instanceof Error ? e.message : "生成失败");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (autoRun && !pieces && !loading) void run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoRun]);

  const removePiece = (idx: number) => {
    setPieces((d) => {
      if (!d) return d;
      const arr = d.slice();
      arr.splice(idx, 1);
      return arr;
    });
  };

  return (
    <div className="flex h-full flex-col gap-3" data-drop-trash="ai">
      <div className="flex items-center justify-between">
        <div
          className="flex items-center gap-2 text-sm font-semibold tracking-widest"
          style={{ fontFamily: "var(--font-serif)" }}
        >
          <Sparkles className="h-4 w-4 text-[color:var(--color-coral)]" />
          诗歌碎片
        </div>
        <Button
          onClick={run}
          disabled={loading}
          size="sm"
          variant="ghost"
          className="h-8 px-2 text-xs"
        >
          <RefreshCw className={`mr-1 h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          {loading ? "生成中" : "换一批"}
        </Button>
      </div>

      {error && <p className="text-xs text-destructive">{error}</p>}

      <div className="flex-1 overflow-y-auto pr-1">
        {!pieces && loading && (
          <div className="mt-8 text-center text-xs text-muted-foreground">
            正在为 TA 挑选词语…
          </div>
        )}
        {pieces && (
          <div className="flex flex-wrap items-start gap-2.5">
            {pieces.map((p, i) => (
              <DraggableFragment
                key={`${i}-${p.word}`}
                piece={p}
                onDropAway={() => removePiece(i)}
              />
            ))}
          </div>
        )}
      </div>

      <p className="border-t border-border/50 pt-2 text-[10px] leading-relaxed text-muted-foreground">
        拖拽词语到画布 · 样式随机生成 · 选中后点右上角 ✕ 删除
      </p>
    </div>
  );
}

function DraggableFragment({
  piece,
  onDropAway,
}: {
  piece: Piece;
  onDropAway: () => void;
}) {
  return (
    <div
      draggable
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = "copy";
        e.dataTransfer.setData(
          "application/x-collage",
          JSON.stringify({
            kind: "text",
            variant: piece.variant,
            content: piece.word,
            fontFamily:
              piece.variant === "grid-note" || piece.variant === "blue-washi"
                ? "hand"
                : "serif",
          }),
        );
      }}
      onDragEnd={(e) => {
        if (e.dataTransfer.dropEffect === "copy") onDropAway();
      }}
      className="cursor-grab transition hover:-translate-y-0.5 active:cursor-grabbing"
      title="拖拽到画布"
      style={{
        transform: `scale(${piece.word.length > 8 ? 0.68 : 0.8})`,
        transformOrigin: "top left",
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
          fontFamily:
            piece.variant === "grid-note" || piece.variant === "blue-washi" ? "hand" : "serif",
        }}
      />
    </div>
  );
}
