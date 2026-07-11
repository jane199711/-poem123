/**
 * 本地诗歌碎片生成器 —— 完全在浏览器本地运行，不接入任何真实 API / 网络。
 *
 * 取材遵循「拼贴诗 / found poetry」的本意：从现成的印刷文字里剪取词语再重组。
 * 两条词库主线（均为离线本地、原创或通用化改写，不逐字照搬版权作品）：
 *   1) 诗歌词库（poetry）——经典 / 现当代 / 外国诗歌里的意象词与短片段（月光、盐、灰烬、麦田、钟声…）
 *   2) 日常印刷词库（press）——报纸 / 杂志 / 票据 / 广告 / 旧书里"被剪下"的文字（天气预报、末班车、详见背面…）
 * 已剔除网络流行语与鸡汤式文艺整句。
 *
 * 映射规则：内容词（名词 / 形容词 / 短片段）以「主题模板」为主导，再叠加「关系 / 风格 / 情绪」；
 * 中性词（动词 / 副词 / 连词 / 助词）走公共池。不同主题产出差异明显、重复度低。
 */

import type { Preset, Template, Relation } from "./work-storage";

type Pools = {
  nouns: string[];
  adjectives: string[]; // 统一以「的」结尾
  verbs: string[]; // 统一 2 字
  adverbs: string[];
  conjunctions: string[];
  particles: string[]; // 助词 / 代词
  imagery: string[]; // 短片段 2-8 字（剪自文本的语感）
};

type PoolPart = Partial<Pools>;

/* ------------------------------------------------------------------ */
/* 公共池：中性、连接性词汇，可跨主题复用                                */
/* ------------------------------------------------------------------ */

const SHARED: Pools = {
  nouns: [
    "月光", "海", "夜", "风", "云", "雨", "雪", "影子",
    "时间", "名字", "窗", "门", "路", "桥", "街", "灯",
    "镜子", "火", "盐", "面包", "报纸", "站台", "车票", "邮票",
    "信", "书页", "阳台", "街角", "黄昏", "清晨", "河流", "石头",
  ],
  adjectives: [
    "陈旧的", "潮湿的", "遥远的", "安静的", "空的", "微小的",
    "破碎的", "透明的", "明亮的", "缓慢的", "沉默的", "冰冷的",
    "温热的", "泛黄的", "干燥的", "松散的", "昏黄的", "幽深的",
  ],
  verbs: [
    "打开", "关上", "走过", "停下", "遗忘", "记得", "抵达", "出发",
    "燃烧", "熄灭", "落下", "升起", "触碰", "收集", "埋葬", "种下",
    "收割", "缝补", "擦亮", "折叠", "撕开", "翻开", "合上", "路过",
    "张望", "呼喊", "沉入", "漫过", "停靠", "归来", "拾起", "遗落",
    "剪下", "粘贴", "拼凑", "涂改", "眺望", "守候", "点亮", "藏进",
  ],
  adverbs: [
    "忽然", "静静", "终于", "缓缓", "偶尔", "始终", "渐渐", "恰好",
    "依然", "慢慢", "常常", "又一次", "悄悄", "独自", "刚好", "一再",
    // 新增：常用副词 + 方位介词
    "正在", "一直", "已经", "还", "也", "都", "只", "才", "就",
    "在", "从", "向", "朝", "沿着", "穿过", "越过", "绕过",
    "忽然间", "不知不觉", "不知不觉地", "恍然", "蓦然",
    "轻轻地", "缓缓地", "默默地", "深深地", "紧紧地", "久久地",
    "再一次", "再一次地", "一遍又一遍",
  ],
  conjunctions: [
    "而是", "尽管", "于是", "以及", "然后", "却又", "因为", "如果", "只要", "哪怕",
    // 新增：连词
    "可是", "但是", "不过", "然而", "所以", "因此", "或者", "或是",
    "不仅", "而且", "既然", "除非", "无论", "不管", "即使", "纵使",
    "于是便", "哪怕只是", "就算", "倘若", "假如",
  ],
  particles: [
    "你", "我", "他们", "着", "了", "的", "之", "把", "我们", "彼此", "而", "与",
    // 新增：助词 / 代词 / 地 / 得
    "地", "得", "过", "被", "让", "给", "替", "为", "它", "她", "他",
    "这", "那", "这儿", "那儿", "哪里", "哪儿", "谁", "什么", "怎么",
    "自己", "大家", "有人", "没人", "人人", "处处", "时时",
    "似的", "般", "一样", "一般", "般地", "似地",
    "吧", "呢", "吗", "啊", "呀", "罢", "罢了", "而已",
  ],
  imagery: [
    "在人间", "向着远方", "以及夜晚", "一整个下午", "第几页",
    "无人认领", "详见背面", "此页空白", "很多年以后",
  ],
};

/* ------------------------------------------------------------------ */
/* 主题模板池：名词 / 形容词 / 动词 / 短片段，各主题独立、区分度高          */
/* ------------------------------------------------------------------ */

const TEMPLATE_POOLS: Record<Template, PoolPart> = {
  birthday: {
    nouns: ["蜡烛", "火柴", "年岁", "礼物", "糖", "气球", "烛火", "蛋糕", "纸屑", "岁数", "贺卡", "彩带"],
    adjectives: ["崭新的", "明亮的", "甜的", "圆的"],
    verbs: ["点燃", "吹灭", "长大", "许下"],
    imagery: ["又一岁", "第一支蜡烛", "烛火里", "写在贺卡上", "把年岁"],
  },
  anniversary: {
    nouns: ["旧照片", "戒指", "年轮", "合影", "唱片", "日历", "周年", "相框", "船票", "底片"],
    adjectives: ["泛旧的", "漫长的", "并肩的", "褪色的"],
    verbs: ["陪伴", "回望", "重逢", "收存"],
    imagery: ["又一年", "同一天", "旧照片里", "并肩走过", "日历翻到"],
  },
  confession: {
    nouns: ["心跳", "手心", "目光", "情书", "月色", "唇", "耳语", "脸颊"],
    adjectives: ["滚烫的", "脸红的", "慌乱的", "隐秘的"],
    verbs: ["靠近", "牵手", "心动", "脸红"],
    imagery: ["说不出口", "在你耳边", "月色里", "偷偷写下", "关于喜欢"],
  },
  thanks: {
    nouns: ["掌心", "灯火", "旧时光", "恩情", "港湾", "屋檐", "后盾"],
    adjectives: ["温暖的", "踏实的", "安稳的", "妥帖的"],
    verbs: ["感谢", "回报", "铭记", "收下"],
    imagery: ["谢谢你", "在身边", "那些日子", "替我", "一直都在"],
  },
  missing: {
    nouns: ["月台", "长夜", "归途", "山海", "信箱", "邮戳", "站台", "时差", "候鸟", "旧信"],
    adjectives: ["空落的", "遥远的", "辗转的", "未寄的"],
    verbs: ["眺望", "守候", "想念", "等候"],
    imagery: ["隔着山海", "写给远方", "在夜里", "还没寄出", "山那边"],
  },
  free: {
    nouns: ["旷野", "远山", "晚风", "海岸", "星河", "山巅", "云端", "长风", "旅途", "田野"],
    adjectives: ["辽阔的", "自在的", "无边的", "松散的"],
    verbs: ["出发", "流浪", "追逐", "放空"],
    imagery: ["去远方", "向着大海", "在路上", "旷野里", "一个人"],
  },
};

/* ------------------------------------------------------------------ */
/* 关系池：按"送给谁"追加专属味道                                        */
/* ------------------------------------------------------------------ */

const RELATION_POOLS: Record<Relation, PoolPart> = {
  lover: {
    nouns: ["心上人", "拥抱", "十指", "情话", "眉眼"],
    adjectives: ["缠绵的"],
    imagery: ["余生", "共度", "枕边"],
  },
  friend: {
    nouns: ["老友", "并肩", "江湖", "旧交", "干杯"],
    adjectives: ["仗义的"],
    imagery: ["一程山水", "很多年", "同行"],
  },
  family: {
    nouns: ["家", "灯火", "团圆", "饭香", "门廊"],
    adjectives: ["温热的"],
    imagery: ["回家", "灯还亮着", "饭桌上"],
  },
  self: {
    nouns: ["自己", "独处", "镜中", "留白"],
    adjectives: ["松弛的"],
    imagery: ["给自己", "慢一点", "独处时"],
  },
  other: {
    nouns: ["心意", "牵挂"],
    adjectives: ["珍重的"],
    imagery: ["给你", "珍重"],
  },
};

/* ------------------------------------------------------------------ */
/* 风格池（7 种）：主要影响形容词与少量名词                              */
/* ------------------------------------------------------------------ */

const STYLE_POOLS: Record<string, PoolPart> = {
  清新: { adjectives: ["清澈的", "湿润的"], nouns: ["晨露", "草木", "柠檬"] },
  忧郁: { adjectives: ["灰蓝的", "阴郁的", "潮润的"], nouns: ["雨季", "深夜", "苔痕"] },
  温柔: { adjectives: ["柔软的", "温软的"], nouns: ["棉花", "掌心", "月色"] },
  俏皮: { adjectives: ["轻快的", "顽皮的"], nouns: ["口哨", "弹珠", "跳格子"] },
  复古: { adjectives: ["泛黄的", "做旧的", "陈旧的"], nouns: ["留声机", "邮戳", "胶片", "旧报纸"] },
  轻盈: { adjectives: ["飘忽的", "蓬松的"], nouns: ["羽毛", "蒲公英", "云絮"] },
  热烈: { adjectives: ["滚烫的", "炽热的"], nouns: ["火焰", "盛夏", "骄阳"] },
};

/** 风格 → 短片段取材来源（poetry 诗歌语感 / press 报刊日常） */
const STYLE_TO_REGISTER: Record<string, ("poetry" | "press")[]> = {
  清新: ["press", "poetry"],
  忧郁: ["poetry"],
  温柔: ["poetry"],
  俏皮: ["press"],
  复古: ["press", "poetry"],
  轻盈: ["poetry"],
  热烈: ["poetry"],
};

/* ------------------------------------------------------------------ */
/* 情绪池（8 种）：影响形容词与短片段                                    */
/* ------------------------------------------------------------------ */

const MOOD_POOLS: Record<string, PoolPart> = {
  想念: { adjectives: ["绵长的"], imagery: ["想你", "在远方"] },
  温柔: { adjectives: ["温软的"], imagery: ["轻一点", "落进梦里"] },
  怅然: { adjectives: ["怅惘的"], imagery: ["散在风里", "说不清"] },
  雀跃: { adjectives: ["雀跃的"], imagery: ["蹦跳着", "藏不住的"] },
  感激: { adjectives: ["感念的"], imagery: ["谢谢", "记在心里"] },
  释然: { adjectives: ["释然的"], imagery: ["放下了", "笑着告别"] },
  浪漫: { adjectives: ["浪漫的"], imagery: ["月色刚好", "为你"] },
  悸动: { adjectives: ["悸动的"], imagery: ["漏了一拍", "心里一动"] },
};

/* ------------------------------------------------------------------ */
/* 短片段素材库（按取材来源分类）                                        */
/* ------------------------------------------------------------------ */

const REGISTER_IMAGERY: Record<"poetry" | "press", string[]> = {
  // 诗歌语感：经典 / 现当代 / 外国诗歌里的意象词与短片段（通用化改写）
  poetry: [
    "在黑暗里", "海的那边", "麦田尽头", "一粒盐", "灰烬之上",
    "群山之间", "钟声落下", "光穿过窗", "镜中的人", "潮水退去",
    "夜的边缘", "远方的灯", "玫瑰与盐", "面包与酒", "海与石头", "沉默的钟",
  ],
  // 日常印刷：报纸 / 杂志 / 票据 / 广告 / 旧书里"被剪下"的文字
  press: [
    "天气预报", "本报讯", "详见第八版", "头版头条", "末班车",
    "到站请下车", "此路不通", "今日特价", "招领启事", "无人认领",
    "遗失声明", "营业至深夜", "下期预告", "背面继续", "本页空白",
    "航班晚点", "星座运势", "分类广告", "寻人启事", "有效期至",
  ],
};

/* ------------------------------------------------------------------ */
/* 工具函数                                                            */
/* ------------------------------------------------------------------ */

function shuffle<T>(arr: T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** 从 pool 里取 n 个未被使用过的词，取完即加入 used（全局去重） */
function take(pool: string[] | undefined, n: number, used: Set<string>): string[] {
  if (!pool || n <= 0) return [];
  const out: string[] = [];
  for (const w of shuffle(pool)) {
    const t = w.trim();
    if (!t || used.has(t)) continue;
    used.add(t);
    out.push(t);
    if (out.length >= n) break;
  }
  return out;
}

type Tier = { pool?: string[]; max: number };

/** 按优先级填充：靠前的 tier 先取，最后一个 tier 兜底补满 target */
function build(target: number, tiers: Tier[], used: Set<string>): string[] {
  const out: string[] = [];
  for (const tier of tiers) {
    if (out.length >= target) break;
    const need = Math.min(tier.max, target - out.length);
    out.push(...take(tier.pool, need, used));
  }
  return out;
}

function gather(key: keyof Pools, parts: (PoolPart | undefined)[]): string[] {
  return parts.flatMap((p) => (p ? p[key] ?? [] : []));
}

function normalizeAdj(w: string): string {
  const t = w.trim();
  return t.endsWith("的") ? t : `${t}的`;
}

/* ------------------------------------------------------------------ */
/* 主函数                                                             */
/* ------------------------------------------------------------------ */

/**
 * 生成一组诗歌碎片（混合词性、乱序、全局去重）。
 * 词性配比约为：名词10 · 形容词6 · 动词8 · 副词3 · 连词2 · 助词/代词3 · 短片段5 ≈ 37 个，
 * 内容词以「主题」为主导，叠加「关系 / 风格 / 情绪」，不同主题产出差异明显。
 */
export function generateLocalFragments(preset?: Preset | null): string[] {
  const tpl = preset?.template ? TEMPLATE_POOLS[preset.template] : undefined;
  const relp = preset?.relation ? RELATION_POOLS[preset.relation] : undefined;
  const stylePools = (preset?.style ?? []).map((s) => STYLE_POOLS[s]).filter(Boolean);
  const moodPools = (preset?.moods ?? []).map((m) => MOOD_POOLS[m]).filter(Boolean);

  // 短片段取材来源：由风格决定；未选风格时混用诗歌 + 报刊
  const registers = new Set<"poetry" | "press">();
  for (const s of preset?.style ?? []) {
    for (const r of STYLE_TO_REGISTER[s] ?? []) registers.add(r);
  }
  if (registers.size === 0) {
    registers.add("poetry");
    registers.add("press");
  }
  const registerImagery = [...registers].flatMap((r) => REGISTER_IMAGERY[r]);

  const styleNouns = gather("nouns", stylePools);
  const styleAdj = gather("adjectives", stylePools);
  const moodAdj = gather("adjectives", moodPools);
  const moodImagery = gather("imagery", moodPools);

  const used = new Set<string>();

  const nouns = build(
    12,
    [
      { pool: tpl?.nouns, max: 6 },
      { pool: styleNouns, max: 3 },
      { pool: relp?.nouns, max: 2 },
      { pool: SHARED.nouns, max: 10 },
    ],
    used,
  );

  // 单音节名词作为点缀（少量）
  const monoNouns = take(MONO_NOUNS, 8, used);

  const adjectives = build(
    8,
    [
      { pool: styleAdj, max: 3 },
      { pool: moodAdj, max: 2 },
      { pool: tpl?.adjectives, max: 3 },
      { pool: relp?.adjectives, max: 1 },
      { pool: SHARED.adjectives, max: 7 },
    ],
    used,
  ).map(normalizeAdj);

  // 单音节形容词点缀
  const monoAdjs = take(MONO_ADJ, 4, used);

  const verbs = build(
    10,
    [
      { pool: tpl?.verbs, max: 3 },
      { pool: SHARED.verbs, max: 9 },
    ],
    used,
  );

  // 单音节动词（含转品）点缀
  const monoVerbs = take(MONO_VERBS, 5, used);

  // 虚词恢复到自然比例
  const adverbs = build(4, [{ pool: SHARED.adverbs, max: 4 }], used);
  const conjunctions = build(3, [{ pool: SHARED.conjunctions, max: 3 }], used);
  const particles = build(5, [{ pool: SHARED.particles, max: 5 }], used);

  const imagery = build(
    5,
    [
      { pool: tpl?.imagery, max: 2 },
      { pool: moodImagery, max: 1 },
      { pool: relp?.imagery, max: 1 },
      { pool: registerImagery, max: 2 },
      { pool: SHARED.imagery, max: 5 },
    ],
    used,
  );

  // 比例：双音节实词(~60%) > 单音节点缀(~15%) > 虚词+短片段(~25%)
  const pieces = [
    ...nouns,           // 双音节名词（主体）
    ...adjectives,      // 形容词
    ...verbs,           // 动词
    ...monoNouns,       // 单音节名词（节奏锚点，少量）
    ...monoAdjs,        // 单音节形容词（少量）
    ...monoVerbs,       // 单音节动词/转品（少量）
    ...imagery,         // 短片段
    ...adverbs,         // 副词（适量）
    ...conjunctions,    // 连词（适量）
    ...particles,       // 助词/代词（适量）
  ];

  // 打乱，保证不同词性随机穿插
  return shuffle(pieces.filter((p) => p.length > 0));
}

/* ------------------------------------------------------------------ */
/* 一键成诗：按简单汉语语法组句，返回若干"诗行"（每行是若干词块）        */
/* ------------------------------------------------------------------ */

const PRONOUNS = ["你", "我", "我们", "他们", "彼此"];

function uniq(arr: string[]): string[] {
  return Array.from(new Set(arr.filter(Boolean)));
}

/** 按类别构建合并词库（主题/关系/风格/情绪优先，公共池兜底） */
function buildCats(preset?: Preset | null) {
  const tpl = preset?.template ? TEMPLATE_POOLS[preset.template] : undefined;
  const relp = preset?.relation ? RELATION_POOLS[preset.relation] : undefined;
  const stylePools = (preset?.style ?? []).map((s) => STYLE_POOLS[s]).filter(Boolean);
  const moodPools = (preset?.moods ?? []).map((m) => MOOD_POOLS[m]).filter(Boolean);

  const registers = new Set<"poetry" | "press">();
  for (const s of preset?.style ?? []) {
    for (const r of STYLE_TO_REGISTER[s] ?? []) registers.add(r);
  }
  if (registers.size === 0) {
    registers.add("poetry");
    registers.add("press");
  }
  const registerImagery = [...registers].flatMap((r) => REGISTER_IMAGERY[r]);

  const catOf = (k: keyof Pools): string[] =>
    uniq([
      ...(tpl?.[k] ?? []),
      ...gather(k, stylePools),
      ...gather(k, moodPools),
      ...(relp?.[k] ?? []),
      ...SHARED[k],
    ]);

  return {
    nouns: catOf("nouns"),
    adjectives: catOf("adjectives").map(normalizeAdj),
    verbs: catOf("verbs"),
    adverbs: SHARED.adverbs.slice(),
    conjunctions: SHARED.conjunctions.slice(),
    pronouns: PRONOUNS.slice(),
    imagery: uniq([
      ...(tpl?.imagery ?? []),
      ...gather("imagery", moodPools),
      ...(relp?.imagery ?? []),
      ...registerImagery,
      ...SHARED.imagery,
    ]),
  };
}

/** 取一个未用过的词，偏向词库前部（主题词），带轻随机 */
function pickFrom(arr: string[], used: Set<string>): string {
  const avail = arr.filter((w) => !used.has(w));
  if (!avail.length) return "";
  const w = avail[Math.floor(Math.random() * Math.min(avail.length, 6))];
  used.add(w);
  return w;
}

/* ------------------------------------------------------------------ */
/* 单音节实词库 —— 现代诗节奏的核心：简洁、有力、高密度               */
/* ------------------------------------------------------------------ */

/** 单音节名词（高频意象词）：风、梦、光、夜… */
const MONO_NOUNS = [
  // 自然
  "风", "梦", "光", "夜", "雪", "雨", "花", "海", "山", "云",
  "星", "月", "日", "水", "石", "火", "烟", "尘", "影", "声",
  "春", "秋", "冬", "夏", "露", "霜", "雾", "雷", "电", "冰",
  // 身体 / 感官
  "眼", "手", "心", "脸", "唇", "骨", "血", "泪", "息", "指",
  // 物体
  "灯", "门", "窗", "桥", "路", "船", "岛", "岸", "城", "街",
  "信", "书", "纸", "墨", "镜", "钟", "钥", "锁", "绳", "线",
  // 抽象
  "名", "字", "诗", "歌", "话", "谜", "愿", "念", "愁", "喜",
  "空", "白", "蓝", "红", "暗", "亮", "暖", "冷", "远", "近",
  "真", "假", "旧", "新", "慢", "快", "深", "浅", "重", "轻",
];

/** 单音节形容词（可活用为名词或动词） */
const MONO_ADJ = [
  "湿", "干", "软", "硬", "脆", "甜", "苦", "酸", "咸", "辣",
  "静", "闹", "乱", "净", "脏", "满", "空", "缺", "余", "剩",
  "明", "暗", "清", "浊", "浓", "淡", "稠", "稀", "紧", "松",
  "生", "熟", "鲜", "腐", "野", "乖", "疯", "傻", "灵", "钝",
];

/** 单音节动词（含可由名词转品的用法） */
const MONO_VERBS = [
  "开", "关", "走", "停", "飞", "落", "升", "沉", "浮", "漂",
  "烧", "灭", "碎", "裂", "断", "折", "弯", "直", "翻", "倒",
  "醒", "睡", "哭", "笑", "喊", "听", "看", "摸", "碰", "握",
  "写", "读", "画", "唱", "说", "想", "忘", "记", "等", "追",
  "藏", "找", "丢", "拾", "种", "收", "缝", "补", "洗", "晒",
  "咬", "吞", "吻", "抱", "靠", "坐", "站", "躺", "趴", "跪",
  // 常见转品用法（本为名词/形容词，常作动词）
  "风", "雨", "梦", "光", "雪", "花", "雾", "烟", "盐", "锈",
];

/* ---------- 陌生化 / 转品专用词库 ---------- */

// 时间状语（铺陈画面，保留少量）
const TIME_ADV = [
  "黄昏时", "深夜里", "清晨", "雨天", "傍晚", "午夜",
  "立秋那天", "多年以后", "那年冬天", "黎明前",
];
// 地点状语（精简）
const PLACE_ADV = [
  "在巷口", "在窗边", "在海边", "在信里", "在梦中",
  "在月台", "在指尖", "在人间",
];
// 感官形容词（跨域嫁接）
const SENSORY_ADJ = [
  "苦涩的", "微甜的", "咸的", "微酸的", "滚烫的", "冰凉的",
  "毛茸茸的", "生锈的", "潮湿的", "松脆的", "发霉的", "褪色的",
];
// 抽象名词（被感官形容嫁接的对象）
const ABSTRACT_N = [
  "星期天", "黄昏", "清晨", "时间", "记忆", "孤独", "沉默", "秋天",
  "夜晚", "名字", "心事", "距离", "告别", "等待", "星期一", "乡愁",
];
// 宏大意象（与小动作碰撞）
const BIG_N = [
  "宇宙", "星辰", "银河", "群山", "海洋", "黑夜", "世界", "远方", "天空", "深渊",
];
// 拟人化小动作
const SMALL_VERB = [
  "打喷嚏", "迷路", "失眠", "眨眼", "结巴", "害羞",
  "打盹", "走神", "脸红", "咳嗽", "打哈欠", "踮脚",
];

function rand<T>(a: T[]): T {
  return a[Math.floor(Math.random() * a.length)];
}

/**
 * 生成一首"可拼贴"的短诗：返回若干诗行，每行是若干词块。
 *
 * 三大原则 + 比例平衡：
 *  · 实词密度高——双音节实词为主体，名词为骨干，承载丰富意象
 *  · 词性活用（转品）——名作动、形作名、形作动等，制造陌生化
 *  · 单音节词作为节奏锚点和意象亮点——不占主体但关键位置出现
 *  · 虚词适量——副词/连词/助词自然嵌入，不做极端压缩
 */
export function generateLocalPoem(preset?: Preset | null): string[][] {
  const c = buildCats(preset);
  const used = new Set<string>();
  const pk = (arr: string[]) => pickFrom(arr, used);

  // ─── 双音节实词取词器（主体）───────────────
  const noun = () => pk(c.nouns);       // 双音节名词：月光、海、站台、信…
  const padj = () => pk(c.adjectives);   // 形容词(的)：潮湿的、遥远的、安静的…
  const verb = () => pk(c.verbs);       // 双音节动词：打开、走过、遗忘、燃烧…

  // ─── 单音节取词器（节奏锚点，少量使用）─────
  const mn = () => pk(MONO_NOUNS);      // 单音节名词：风、梦、光、夜、花…
  const ma = () => pk(MONO_ADJ);        // 单音节形容词：湿、软、甜、冷…
  const mv = () => pk(MONO_VERBS);      // 单音节动词（含转品）：落、烧、碎、醒…

  // ─── 稀有 / 装饰性词汇 ────────────────────
  const sAdj = () => pk(SENSORY_ADJ);
  const aNoun = () => pk(ABSTRACT_N);
  const big = () => pk(BIG_N);
  const sVerb = () => pk(SMALL_VERB);
  const time = () => pk(TIME_ADV);
  const place = () => pk(PLACE_ADV);

  // ─── 虚词（适量使用）──────────────────────
  const adv = () => pk(c.adverbs);       // 副词：忽然、终于、悄悄、缓缓…
  const conj = () => pk(c.conjunctions); // 连词：如果、可是、于是、哪怕…

  // ══════════════════════════════════════════
  // 六行结构：双音节为主体 + 单音节点缀 + 虚词自然嵌合
  // ══════════════════════════════════════════

  // ─── 行1: 铺陈画面（双音节为主 + 时间/地点状语）
  // 例：黄昏时 我 悄悄 收藏 泛黄的 名字
  // 例：在窗边 远远的 灯火 终于 点亮
  const sceneLines = [
    () => [time(), "我", adv(), verb(), padj(), noun()],
    () => [place(), noun(), verb(), padj(), noun()],
    () => ["我", verb(), place(), padj(), noun()],
    () => ["我", adv(), verb(), noun(), ma()],       // 双音+单混：我 悄慢 遗落 梦
    () => [time(), noun(), adv(), mv(), noun()],     // 黄昏时 风 终于 落 进 海
  ];

  // ─── 行2: 转品句（陌生化核心）──────────────
  // 例：用月光写诗 / 把夜折叠 / 梦生锈了
  const zhuanpinLines = [
    () => ["用", noun(), verb(), noun()],           // 用+名+动+名：用 月光 写 信
    () => ["把", noun(), mv()],                     // 把+名+动(转品)：把 夜 折叠
    () => [noun(), mv(), "着"],                     // 名+动(转品)+着：梦 锈着
    () => [mn(), mv(), noun()],                     // 单字名+转品+双音名：风 吹 散 记忆
    () => [padj(), noun(), mv()],                   // 形+名+转品：泛黄的 纸 碎
    () => [noun(), "像", sAdj(), aNoun()],          // 名+像+感官形+抽象名：你 像 苦涩的 星期天
    () => [big(), sVerb()],                         // 宏大物+小动作：宇宙 打喷嚏
  ];

  // ─── 行3: 主谓宾式（实词密集）───────────────
  // 例：潮湿的夜吞没灯火 / 手握住遥远的名字
  const denseSVO = [
    () => [padj(), noun(), verb(), noun()],         // 形+名+动+名：潮湿的 夜 吞没 灯
    () => [noun(), verb(), padj(), noun()],         // 名+动+形+名：风 翻开 泛黄的 信
    () => ["我", verb(), noun(), padj(), noun()],   // 我+动+名+形+名：我 收集 咸 的 贝壳
    () => [noun(), noun(), verb()],                 // 双名并置+动：手 握 诗（省略谓语）
    () => [sAdj(), aNoun(), verb()],               // 感官形+抽象名+动：苦涩的 星期天 燃烧
    () => [noun(), verb(), place()],                // 名+动+地点：银河 掉进 梦里
  ];

  // ─── 行4: 陌生化嫁接 + 虚词连接 ─────────────
  // 例：如果星辰依然闪烁 / 可是风带着咸的海
  const graftLines = [
    () => [conj(), big(), adv(), verb()],           // 如果 星辰 依然 闪烁
    () => [conj(), aNoun(), verb(), sAdj()],        // 可是 孤独 像 生锈 的 铁
    () => [aNoun(), sAdj(), ma(), noun()],          // 记忆 是 咸 的 海
    () => [big(), mv(), mn()],                      // 宇宙 打 个 盹
    () => [conj(), padj(), noun(), adv(), mv()],    // 尽管 破碎的 影子 终于 醒 来
    () => [noun(), "却", verb(), ma(), mn()],       // 你 却 走进 冷 的 夜
  ];

  // ─── 行5: 短句顿挫（2-4词块）────────────────
  // 例：灯灭了 / 雪落下 / 慢慢地 等
  const shortPunch = [
    () => [padj(), noun()],                         // 形+名：潮湿的 夜
    () => [noun(), verb()],                         // 名+动：雪 融化
    () => [adv(), verb()],                          // 副+动：终于 停下
    () => [mn(), ma()],                             // 单形+单名：冷 的 光
    () => [noun(), mn()],                           // 双名+单名：灯火 暗
    () => [verb(), "我"],                           // 动+我：望向 我 → 忘记 我
  ];

  // ─── 行6: 收束长句（情感落点，带虚词呼吸）───
  // 例：我终于在风里读到你的名字 / 如果遥远的星辰依然为你亮着
  const closeLines = [
    () => ["我", adv(), verb(), place(), padj(), noun()], // 我 终于 在 窗边 读到 你的 名字
    () => ["我", adv(), verb(), padj(), noun(), adv()],  // 我 悄悄 遗落 温柔的 夜 渐渐
    () => [time(), "我", verb(), conj(), padj(), noun()],// 黄昏时 我 记得 哪怕 潮湿的 名字
    () => [place(), "我们", adv(), verb(), noun()],       // 在窗边 我们 静静 点亮 灯
    () => [conj(), padj(), noun(), adv(), verb()],       // 如果 遥远的 星辰 依然 闪烁
    () => ["让", noun(), verb(), "回", "来"],             // 让 梦 飞 回 来
  ];

  // ═════ 组装六行 ═════
  const lines: string[][] = [];
  lines.push(rand(sceneLines)());     // 1. 铺陈画面
  lines.push(rand(zhuanpinLines)());  // 2. 转品句
  lines.push(rand(denseSVO)());      // 3. 主谓宾
  lines.push(rand(graftLines)());    // 4. 陌生化嫁接+虚词
  lines.push(rand(shortPunch)());    // 5. 短句顿挫
  lines.push(rand(closeLines)());    // 6. 收束

  const result = lines.map((l) => l.filter(Boolean)).filter((l) => l.length > 0);

  // 保底：确保每行至少 2 个词块
  for (const line of result) {
    while (line.length < 2) {
      const extra = mn() || noun() || aNoun() || "远方";
      if (!extra || line.includes(extra)) break;
      line.push(extra);
    }
  }

  return result;
}


