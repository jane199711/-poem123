import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Canvas,
  createElement,
  downloadPng,
  TEXT_VARIANTS,
  type CanvasElement,
  type ElementKind,
} from "@/components/collage/Canvas";
import { FallingFragments } from "@/components/collage/FallingFragments";
import { generateLocalPoem, generateLocalFragments } from "@/lib/poetry.local";
import {
  savePreset,
  loadPreset,
  type Relation,
  type Template,
  RELATION_LABEL,
  TEMPLATE_LABEL,
} from "@/lib/work-storage";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Download,
  ChevronLeft,
  Wand2,
  Play,
  Pause,
  Gift,
  Sparkles,
  Heart,
  Feather,
} from "lucide-react";

export const Route = createFileRoute("/studio")({
  head: () => ({
    meta: [{ title: "工作台 · 拼首诗" }],
  }),
  component: StudioPage,
});

const STYLES = ["清新", "忧郁", "温柔", "俏皮", "复古", "轻盈", "热烈"];
const MOODS = ["想念", "温柔", "怅然", "雀跃", "感激", "释然", "浪漫", "悸动"];

const TEMPLATES: { key: Template; icon: React.ReactNode; hint: string }[] = [
  { key: "birthday", icon: <Gift className="h-4 w-4" />, hint: "生日" },
  { key: "anniversary", icon: <Sparkles className="h-4 w-4" />, hint: "纪念" },
  { key: "confession", icon: <Heart className="h-4 w-4" />, hint: "告白" },
  { key: "thanks", icon: <Feather className="h-4 w-4" />, hint: "感谢" },
  { key: "missing", icon: <Feather className="h-4 w-4" />, hint: "想念" },
  { key: "free", icon: <Sparkles className="h-4 w-4" />, hint: "随写" },
];

const RELATIONS: Relation[] = ["lover", "friend", "family", "self", "other"];

function Chip({
  active,
  onClick,
  children,
  small,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
  small?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`max-w-full rounded-full border truncate transition ${
        small ? "px-2 py-0.5 text-[10px]" : "px-3 py-1 text-xs"
      } ${
        active
          ? "border-transparent bg-[color:var(--color-coral)] text-white shadow-sm"
          : "border-border/70 bg-background/60 text-muted-foreground hover:border-[color:var(--color-coral)] hover:text-foreground"
      }`}
    >
      {children}
    </button>
  );
}

function StudioPage() {
  // ─── 预选项状态（原 create 页面的内容）────────
  const [recipient, setRecipient] = useState("");
  const [sender, setSender] = useState("");
  const [relation, setRelation] = useState<Relation>("friend");
  const [template, setTemplate] = useState<Template>("birthday");
  const [style, setStyle] = useState<string[]>(["温柔"]);
  const [moods, setMoods] = useState<string[]>([]);

  // 当任何预选项变化时，实时保存 preset（影响碎片生成）
  useEffect(() => {
    savePreset({
      recipient: recipient.trim() || "你",
      sender: sender.trim() || "你的朋友",
      relation,
      template,
      style,
      scenes: [],
      images: [],
      moods,
    });
  }, [recipient, sender, relation, template, style, moods]);

  // ─── 画布状态 ──────────────────────────────
  const [elements, setElements] = useState<CanvasElement[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hideChrome, setHideChrome] = useState(false);
  const [downloading, setDownloading] = useState(false);

  // ─── 碎片飘落控制 ──────────────────────────
  const [falling, setFalling] = useState(true); // 进入工作台立即开始掉落（初始为全词库随机）
  // 碎片池版本号：每次预设变化时递增，触发 FallingFragments 重建词池
  const [fragmentKey, setFragmentKey] = useState(0);

  // ─── 左侧菜单栏状态 ────────────────────────
  const [sidebarVisible, setSidebarVisible] = useState(true);
  const [sidebarAutoHidden, setSidebarAutoHidden] = useState(false);
  const sidebarHideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [hasSelectedOnce, setHasSelectedOnce] = useState(false);

  // 首次选好后2秒自动隐藏
  const scheduleAutoHide = useCallback(() => {
    if (sidebarHideTimerRef.current) clearTimeout(sidebarHideTimerRef.current);
    if (!hasSelectedOnce) {
      setHasSelectedOnce(true);
      sidebarHideTimerRef.current = setTimeout(() => {
        setSidebarAutoHidden(true);
        setSidebarVisible(false);
      }, 2000);
    }
  }, [hasSelectedOnce]);

  // 鼠标移到左侧边缘显示菜单栏
  const handleSidebarMouseEnter = () => {
    if (sidebarHideTimerRef.current) clearTimeout(sidebarHideTimerRef.current);
    if (sidebarAutoHidden) {
      setSidebarVisible(true);
    }
  };
  const handleSidebarMouseLeave = () => {
    if (sidebarAutoHidden && hasSelectedOnce) {
      sidebarHideTimerRef.current = setTimeout(() => {
        setSidebarVisible(false);
      }, 600);
    }
  };

  // 预选项变化时刷新碎片池（如果正在飘落则实时变化）
  useEffect(() => {
    setFragmentKey((k) => k + 1);
  }, [template, style, moods, relation]);

  // ─── To / 署名按钮状态 ─────────────────────
  const [showToEditor, setShowToEditor] = useState(false);
  const [showSigEditor, setShowSigEditor] = useState(false);

  // 初始化时从 localStorage 恢复
  useEffect(() => {
    const p = loadPreset();
    if (p) {
      if (p.recipient && p.recipient !== "你") setRecipient(p.recipient);
      if (p.sender && p.sender !== "你的朋友") setSender(p.sender);
      if (p.relation) setRelation(p.relation);
      if (p.template) setTemplate(p.template);
      if (p.style?.length) setStyle(p.style);
      if (p.moods?.length) setMoods(p.moods);
    }
  }, []);

  // ─── 视图居中 ─────────────────────────────
  const [recenter, setRecenter] = useState<{ x: number; y: number; nonce: number } | null>(null);
  const recenterNonce = useRef(0);
  const recenterOn = (elts: CanvasElement[]) => {
    if (!elts.length) return;
    let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
    for (const e of elts) {
      const w = e.kind === "image" ? (e.width ?? 200) : (e.content?.length ?? 2) * 24 + 50;
      const h = e.kind === "image" ? (e.width ?? 200) * 0.8 : 52;
      a = Math.min(a, e.x); b = Math.min(b, e.y);
      c = Math.max(c, e.x + w); d = Math.max(d, e.y + h);
    }
    recenterNonce.current += 1;
    setRecenter({ x: (a + c) / 2, y: (b + d) / 2, nonce: recenterNonce.current });
  };

  // ─── 生成诗歌（不含 To/署名）───────────────
  const buildPoem = useCallback(
    (p: ReturnType<typeof loadPreset>): CanvasElement[] => {
      const lines = generateLocalPoem(p);
      const rand = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
      const startX = 480;
      const startY = 250;
      const lineH = 82;
      const gap = 42;
      const texts: CanvasElement[] = [];
      lines.forEach((line, li) => {
        let x = startX + (Math.random() - 0.5) * 24;
        const baseY = startY + li * lineH;
        line.forEach((tok) => {
          const variant = rand(TEXT_VARIANTS);
          const fontFamily: "serif" | "hand" =
            variant === "grid-note" || variant === "blue-washi" ? "hand" : "serif";
          texts.push(
            createElement({
              kind: "text",
              variant,
              content: tok,
              fontFamily,
              x,
              y: baseY + (Math.random() - 0.5) * 8,
              rotation: (Math.random() - 0.5) * 4,
            }),
          );
          x += tok.length * 24 + 48 + gap;
        });
      });
      return texts;
    },
    [],
  );

  const generatePoem = () => {
    const p = loadPreset();
    const texts = buildPoem(p);
    setElements(texts);
    recenterOn(texts);
    setSelectedId(null);
  };

  // ─── 下载：临时将 To/署名加入画布 → 导出 → 移除 ──
  const handleDownload = async () => {
    setSelectedId(null);
    setDownloading(true);

    try {
      // 构建当前 preset
      const p = loadPreset();

      // 计算诗歌包围盒以定位 To 和署名
      const textEls = elements.filter((e) => e.kind === "text");
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const e of textEls) {
        const w = (e.content?.length ?? 2) * 24 + 50;
        const h = 52;
        minX = Math.min(minX, e.x); minY = Math.min(minY, e.y);
        maxX = Math.max(maxX, e.x + w); maxY = Math.max(maxY, e.y + h);
      }

      const overlays: CanvasElement[] = [];
      if (textEls.length > 0) {
        overlays.push(
          createElement({
            kind: "header" as ElementKind,
            content: recipient.trim() || p?.recipient || "你",
            x: minX - 80,
            y: minY - 80,
            rotation: -3,
          }),
          createElement({
            kind: "signature" as ElementKind,
            content: sender.trim() || p?.sender || "你的朋友",
            x: maxX - 140,
            y: maxY + 40,
            rotation: 2,
          }),
        );
      }

      // 临时添加到画布
      setElements((els) => [...els, ...overlays]);
      await new Promise((r) => setTimeout(r, 100));
      await downloadPng();

      // 导出完成后移除
      setElements((els) => els.filter((e) => e.kind !== "header" && e.kind !== "signature"));
    } finally {
      setDownloading(false);
    }
  };

  // ─── 切换函数 ─────────────────────────────
  const toggle = (arr: string[], v: string) =>
    arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v];

  // 选择器点击时触发自动隐藏倒计时
  const handleSelectorClick = (fn: () => void) => {
    fn();
    scheduleAutoHide();
  };

  // ─── 首次进入引导教程 ────────────────────
  const TOUR_KEY = "poem-tour-done";
  const [tourStep, setTourStep] = useState<number | null>(() => {
    if (typeof window === "undefined") return null;
    try {
      return window.localStorage.getItem(TOUR_KEY) ? null : 0;
    } catch {
      return null;
    }
  });
  const [tourRect, setTourRect] = useState<{ top: number; left: number; w: number; h: number } | null>(null);

  type TourKind = "next" | "wait-click" | "wait-drag";
  const TOUR_STEPS: {
    kind: TourKind;
    manual?: boolean;
    target?: "to" | "sidebar" | "export" | "sig";
    title: string;
    text: string;
  }[] = [
    { kind: "next", target: "to", title: "写给谁的诗", text: "点这里，填写这首诗要送给的人（如「亲爱的 TA」）。" },
    { kind: "next", target: "sidebar", title: "挑选主题与情绪", text: "在左侧选择主题、风格、情绪，飘落的碎词会实时换成匹配的词。" },
    // 交互：先请用户点击碎片（完成后由用户手动点「下一步」）
    { kind: "wait-click", manual: true, title: "试试点击碎片吧", text: "轻触屏幕上任意一个飘落的碎词，把它固定到画布上。然后点「下一步」继续。" },
    { kind: "next", title: "点击即固定", text: "看，碎词固定成了可自由移动的小素材。可以继续点击更多碎词。" },
    // 交互：请用户拖拽
    { kind: "wait-drag", title: "试试拖拽吧", text: "按住刚才固定的词语，拖动一下，把它摆到喜欢的位置。" },
    { kind: "next", title: "随意摆放", text: "很好，按住可把词语拖到画布任意位置排版。" },
    { kind: "next", title: "拖到右边删除", text: "长按某个词语，右侧会出现删除区，把它拖进红色区域即可删除。" },
    { kind: "next", title: "叠放可替换", text: "把飘落的碎词拖到已有词语上松开，可替换它的内容。" },
    { kind: "next", target: "sig", title: "署名", text: "创作完成后，点这里写下你的署名。" },
    { kind: "next", target: "export", title: "导出作品", text: "满意了就点这里，把整幅拼贴诗导出成图片保存。" },
  ];

  const measureTourTarget = useCallback(() => {
    const step = TOUR_STEPS[tourStep ?? 0];
    if (!step) return;
    const idMap: Record<string, string> = {
      to: "tour-to",
      sidebar: "tour-sidebar",
      export: "tour-export",
      sig: "tour-sig",
    };
    const elId = step.target ? idMap[step.target] : null;
    if (!elId) {
      setTourRect(null);
      return;
    }
    const el = document.getElementById(elId);
    if (el) {
      const r = el.getBoundingClientRect();
      setTourRect({ top: r.top, left: r.left, w: r.width, h: r.height });
    }
  }, [tourStep]);

  useEffect(() => {
    if (tourStep === null) return;
    const t = requestAnimationFrame(measureTourTarget);
    return () => cancelAnimationFrame(t);
  }, [tourStep, measureTourTarget]);

  const endTour = () => {
    setTourStep(null);
    try {
      window.localStorage.setItem(TOUR_KEY, "1");
    } catch {
      /* noop */
    }
  };
  const tourNext = () => {
    if (tourStep === null) return;
    if (tourStep + 1 >= TOUR_STEPS.length) endTour();
    else setTourStep(tourStep + 1);
  };

  // 交互式步骤：等待用户真正执行动作后推进
  useEffect(() => {
    if (tourStep === null) return;
    const step = TOUR_STEPS[tourStep];
    if (!step) return;

    if (step.kind === "wait-click") {
      if (step.manual) return; // 手动步骤：由用户点「下一步」推进
      const handler = (e: PointerEvent) => {
        // 点击教程气泡自身不推进
        const t = e.target as HTMLElement;
        if (t.closest(".tour-bubble")) return;
        tourNext();
      };
      window.addEventListener("pointerdown", handler, { once: true });
      return () => window.removeEventListener("pointerdown", handler);
    }

    if (step.kind === "wait-drag") {
      if (step.manual) return; // 手动步骤：由用户点「下一步」推进
      let startX = 0, startY = 0, listening = false;
      const onDown = (e: PointerEvent) => {
        startX = e.clientX; startY = e.clientY; listening = true;
      };
      const onMove = (e: PointerEvent) => {
        if (!listening) return;
        if (Math.hypot(e.clientX - startX, e.clientY - startY) > 12) {
          window.removeEventListener("pointerdown", onDown);
          window.removeEventListener("pointermove", onMove);
          tourNext();
        }
      };
      window.addEventListener("pointerdown", onDown);
      window.addEventListener("pointermove", onMove);
      return () => {
        window.removeEventListener("pointerdown", onDown);
        window.removeEventListener("pointermove", onMove);
      };
    }
  }, [tourStep, tourNext]);

  return (
    <main className="relative flex h-screen w-screen overflow-hidden">
      {/* ====== 画布 ====== */}
      <div className="absolute inset-0">
        <Canvas
          elements={elements}
          setElements={setElements}
          selectedId={selectedId}
          setSelectedId={setSelectedId}
          hideChrome={hideChrome}
          recenterTo={recenter}
        />
      </div>

      {/* ====== 顶栏 ====== */}
      {!hideChrome && (
        <header className="pointer-events-none absolute inset-x-0 top-0 z-40 flex items-center justify-between px-5 py-4">
          {/* 左侧：返回 + To 按钮 */}
          <div className="pointer-events-auto flex items-center gap-2">
            <Link to="/" className="rounded-full bg-card/85 p-2 shadow-sm ring-1 ring-black/5 backdrop-blur hover:bg-card">
              <ChevronLeft className="h-4 w-4" />
            </Link>

            {/* To 按钮 — 点击可编辑收件人名字 */}
            <div className="relative" id="tour-to">
              <button
                onClick={() => setShowToEditor(!showToEditor)}
                className="flex items-center gap-1.5 rounded-full bg-card/90 px-3 py-1.5 shadow-sm ring-1 ring-black/5 backdrop-blur hover:bg-card transition"
                style={{ fontFamily: "var(--font-script), var(--font-hand)" }}
              >
                <span className="text-[10px] leading-none text-muted-foreground">To</span>
                <span className="text-sm font-semibold" style={{ color: "#7a4a34" }}>
                  {recipient.trim() || "你"}
                </span>
              </button>
              {showToEditor && (
                <div className="absolute left-0 top-full mt-2 z-50 rounded-lg bg-card p-2 shadow-xl ring-1 ring-black/10">
                  <Input
                    value={recipient}
                    onChange={(e) => setRecipient(e.target.value)}
                    placeholder="TA 的名字"
                    className="h-8 w-32 bg-background/90 text-sm"
                    autoFocus
                    onBlur={() => setShowToEditor(false)}
                    onKeyDown={(e) => e.key === "Enter" && setShowToEditor(false)}
                  />
                </div>
              )}
            </div>
          </div>

          {/* 右侧：操作按钮（仅保留导出） */}
          <div className="pointer-events-auto flex items-center gap-2" id="tour-export">
            <Button
              size="sm"
              onClick={handleDownload}
              disabled={downloading || elements.length === 0}
              className="bg-[color:var(--color-coral)] text-white hover:bg-[color:var(--color-coral)]/90"
            >
              <Download className="mr-1 h-4 w-4" /> {downloading ? "导出中…" : "下载诗歌"}
            </Button>
          </div>
        </header>
      )}

      {/* ====== 署名按钮（右下角）===== */}
      {!hideChrome && (
        <div className="pointer-events-auto absolute right-5 bottom-16 z-40" id="tour-sig">
          <div className="relative">
            <button
              onClick={() => setShowSigEditor(!showSigEditor)}
              className="flex items-center gap-1.5 rounded-full bg-card/90 px-3 py-1.5 shadow-sm ring-1 ring-black/5 backdrop-blur hover:bg-card transition"
              style={{ fontFamily: "var(--font-script), var(--font-hand)" }}
            >
              <span className="text-xs leading-none" style={{ color: "oklch(0.35 0.15 25)" }}>—</span>
              <span className="text-sm font-semibold" style={{ color: "oklch(0.35 0.15 25)" }}>
                {sender.trim() || "你的朋友"}
              </span>
            </button>
            {showSigEditor && (
              <div className="absolute bottom-full right-0 mb-2 z-50 rounded-lg bg-card p-2 shadow-xl ring-1 ring-black/10">
                <Input
                  value={sender}
                  onChange={(e) => setSender(e.target.value)}
                  placeholder="你的署名"
                  className="h-8 w-36 bg-background/90 text-sm"
                  autoFocus
                  onBlur={() => setShowSigEditor(false)}
                  onKeyDown={(e) => e.key === "Enter" && setShowSigEditor(false)}
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* ====== 碎片飘落层 ====== */}
      {!hideChrome && falling && (
        <FallingFragments
          placedCount={elements.filter((e) => e.kind === "text").length}
          key={fragmentKey}
          onPinToCanvas={(el) => {
            setElements((prev) => [...prev, el]);
          }}
        />
      )}

      {/* ====== 左侧菜单栏 ====== */}
      {!hideChrome && (
        <>
          {/* 左侧边缘感应区（始终存在，鼠标移入显示菜单）—— 从顶栏下方开始，避免遮挡 To 按钮 */}
          <div
            className="pointer-events-auto absolute left-0 z-[55] w-10"
            style={{ top: 64, height: "calc(100% - 64px)" }}
            onMouseEnter={handleSidebarMouseEnter}
          />

          {/* 左侧菜单栏本体 —— 下移，避免遮挡左上角 To 文本框 */}
          <div
            id="tour-sidebar"
            className={`pointer-events-auto absolute left-0 z-[56] flex w-[200px] flex-col items-center gap-2.5 overflow-y-auto rounded-r-2xl bg-card/94 px-3 py-4 shadow-xl ring-1 ring-black/5 backdrop-blur transition-transform duration-300 ${
              sidebarVisible ? "translate-x-0" : "-translate-x-full"
            }`}
            style={{ top: 64, height: "calc(100% - 80px)" }}
            onMouseEnter={handleSidebarMouseEnter}
            onMouseLeave={handleSidebarMouseLeave}
          >
            {/* 一键成诗按钮 */}
            <Button
              size="sm"
              onClick={generatePoem}
              className="w-full bg-[color:var(--color-coral)] text-white hover:bg-[color:var(--color-coral)]/90"
            >
              <Wand2 className="mr-1 h-4 w-4" /> 一键成诗
            </Button>

            {/* 碎片飘落开关 */}
            <button
              onClick={() => handleSelectorClick(() => setFalling(!falling))}
              className={`flex w-full items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition ${
                falling
                  ? "bg-[color:var(--color-coral)] text-white"
                  : "bg-background/80 text-muted-foreground hover:text-foreground border border-border/50"
              }`}
            >
              {falling ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {falling ? "碎片飘落中" : "开始飘落"}
            </button>

            {/* 分隔线 */}
            <div className="h-px w-full bg-border/40" />

            {/* 主题选择 */}
            <div className="w-full">
              <span className="mb-2 block text-[10px] tracking-wider text-muted-foreground">主题</span>
              <div className="flex flex-wrap gap-1">
                {TEMPLATES.map((t) => (
                  <Chip
                    key={t.key}
                    active={template === t.key}
                    small
                    onClick={() => handleSelectorClick(() => setTemplate(t.key))}
                  >
                    {t.icon}
                    <span className="ml-0.5">{TEMPLATE_LABEL[t.key]}</span>
                  </Chip>
                ))}
              </div>
            </div>

            <div className="h-px w-full bg-border/40" />

            {/* 风格选择 */}
            <div className="w-full">
              <span className="mb-2 block text-[10px] tracking-wider text-muted-foreground">风格</span>
              <div className="flex flex-wrap gap-1">
                {STYLES.map((s) => (
                  <Chip key={s} active={style.includes(s)} small onClick={() => handleSelectorClick(() => setStyle(toggle(style, s)))}>
                    {s}
                  </Chip>
                ))}
              </div>
            </div>

            <div className="h-px w-full bg-border/40" />

            {/* 情绪选择 */}
            <div className="w-full">
              <span className="mb-2 block text-[10px] tracking-wider text-muted-foreground">情绪</span>
              <div className="flex flex-wrap gap-1">
                {MOODS.map((m) => (
                  <Chip key={m} active={moods.includes(m)} small onClick={() => handleSelectorClick(() => setMoods(toggle(moods, m)))}>
                    {m}
                  </Chip>
                ))}
              </div>
            </div>

            {/* 收起提示（仅自动隐藏后显示） */}
            {sidebarAutoHidden && (
              <div className="mt-auto pt-2 text-center text-[9px] text-muted-foreground/60">
                移到左侧可展开
              </div>
            )}
          </div>
        </>
      )}

      {/* ====== 首次进入引导教程 ====== */}
      {tourStep !== null && TOUR_STEPS[tourStep] && (
        <>
          {/* 半透明遮罩：不拦截点击，仅提供视觉聚焦 */}
          <div className="pointer-events-none absolute inset-0 z-[80] bg-black/30" />
          {/* 高亮目标区域 */}
          {tourRect && (
            <div
              className="pointer-events-none absolute z-[81] rounded-xl ring-2 ring-[color:var(--color-coral)]"
              style={{
                top: tourRect.top - 6,
                left: tourRect.left - 6,
                width: tourRect.w + 12,
                height: tourRect.h + 12,
                boxShadow: "0 0 0 9999px rgba(0,0,0,0.3)",
                transition: "all 0.25s ease",
              }}
            />
          )}
          {/* 引导气泡 */}
          <OnboardingBubble
            step={tourStep}
            total={TOUR_STEPS.length}
            kind={TOUR_STEPS[tourStep].kind}
            manual={TOUR_STEPS[tourStep].manual}
            title={TOUR_STEPS[tourStep].title}
            text={TOUR_STEPS[tourStep].text}
            rect={tourRect}
            onNext={tourNext}
            onSkip={endTour}
          />
        </>
      )}
    </main>
  );
}

/* ---------- 首次进入引导气泡 ---------- */
function OnboardingBubble({
  step,
  total,
  kind,
  manual,
  title,
  text,
  rect,
  onNext,
  onSkip,
}: {
  step: number;
  total: number;
  kind: "next" | "wait-click" | "wait-drag";
  manual?: boolean;
  title: string;
  text: string;
  rect: { top: number; left: number; w: number; h: number } | null;
  onNext: () => void;
  onSkip: () => void;
}) {
  // 有锚点时把气泡放在目标右侧/下方；无锚点时居中偏下
  const style: React.CSSProperties = rect
    ? {
        top: Math.min(rect.top, window.innerHeight - 220),
        left: Math.min(rect.left + rect.w + 16, window.innerWidth - 320),
      }
    : { left: "50%", top: "72%", transform: "translateX(-50%)" };

  const isWait = kind !== "next" && !manual;

  return (
    <div
      className="tour-bubble pointer-events-auto absolute z-[82] w-[300px] rounded-2xl bg-card p-4 shadow-2xl ring-1 ring-black/10"
      style={style}
    >
      <div className="mb-1 flex items-center justify-between">
        <span className="text-xs font-semibold" style={{ color: "var(--color-coral)" }}>
          {title}
        </span>
        <span className="text-[10px] text-muted-foreground">{step + 1} / {total}</span>
      </div>
      <p className="text-sm leading-relaxed text-foreground/90">{text}</p>
      <div className="mt-3 flex items-center justify-between">
        <button onClick={onSkip} className="text-[11px] text-muted-foreground underline-offset-2 hover:underline">
          跳过
        </button>
        {isWait ? (
          <span className="text-[10px] text-muted-foreground">完成后自动继续 →</span>
        ) : (
          <button
            onClick={onNext}
            className="rounded-full bg-[color:var(--color-coral)] px-4 py-1.5 text-xs font-medium text-white hover:bg-[color:var(--color-coral)]/90"
          >
            {step + 1 >= total ? "开始创作" : "下一步"}
          </button>
        )}
      </div>
    </div>
  );
}
