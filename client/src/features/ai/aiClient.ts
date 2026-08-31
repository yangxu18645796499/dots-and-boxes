/**
 * AI 对局客户端。
 *
 * 结构：配置持久化、棋盘战术分析、提示词构造、OpenAI 兼容请求、回复解析和棋盘截图。
 * API Key 只在浏览器保存；请求经本项目 /ai/relay 瞬时转发，服务端不持久化密钥。
 * 本文件不控制 React 状态或 Socket 行为，自动代打流程由 useAiPlayer 负责。
 */
import type { PlayerSymbol, RoomState } from '../../types/game';
import { AI_STRATEGY, GAME_RULES } from '../../domain/gameRules';

export type AiConfig = {
  baseUrl: string;
  apiKey: string;
  model: string;
  intervalMs: number;
  useVision: boolean;
};

const AI_CONFIG_KEY = 'dots_and_boxes_ai_v1';

export const DEFAULT_AI_CONFIG: AiConfig = {
  baseUrl: 'https://api.openai.com/v1',
  apiKey: '',
  model: 'gpt-4o-mini',
  intervalMs: 1000,
  useVision: false,
};

export function loadAiConfig(): AiConfig {
  try {
    const raw = localStorage.getItem(AI_CONFIG_KEY);
    if (!raw) {
      return { ...DEFAULT_AI_CONFIG };
    }

    return { ...DEFAULT_AI_CONFIG, ...(JSON.parse(raw) as Partial<AiConfig>) };
  } catch {
    return { ...DEFAULT_AI_CONFIG };
  }
}

export function saveAiConfig(config: AiConfig): void {
  try {
    localStorage.setItem(AI_CONFIG_KEY, JSON.stringify(config));
  } catch {
    // 隐私模式等场景下不可用，忽略（本次会话仍可内存使用）
  }
}

export function allEdges(rows: number, cols: number): string[] {
  const edges: string[] = [];
  for (let r = 0; r <= rows; r += 1) for (let c = 0; c < cols; c += 1) edges.push(`h-${r}-${c}`);
  for (let r = 0; r < rows; r += 1) for (let c = 0; c <= cols; c += 1) edges.push(`v-${r}-${c}`);
  return edges;
}

// 一个盒子的四条边
function boxEdges(r: number, c: number): string[] {
  return [`h-${r}-${c}`, `h-${r + 1}-${c}`, `v-${r}-${c}`, `v-${r}-${c + 1}`];
}

export type BoardAnalysis = {
  // 立即得盒的边：落子即补全某个三边盒
  captureEdges: string[];
  // 安全边：落子后不会产生任何三边盒（对手无法立即得盒）
  safeEdges: string[];
  // 危险边：落子后对手将立即得盒
  riskyEdges: string[];
};

export function analyzeBoard(room: RoomState, candidates: string[]): BoardAnalysis {
  const claimed = new Set(Object.keys(room.claimedEdges));
  const captureEdges = new Set<string>();

  for (let r = 0; r < room.boardRows; r += 1) {
    for (let c = 0; c < room.boardCols; c += 1) {
      const edges = boxEdges(r, c);
      const missing = edges.filter((e) => !claimed.has(e));
      if (missing.length === 1) {
        captureEdges.add(missing[0]);
      }
    }
  }

  const safeEdges: string[] = [];
  const riskyEdges: string[] = [];
  for (const edge of candidates) {
    if (captureEdges.has(edge)) {
      continue;
    }

    const [o, rs, cs] = edge.split('-');
    const rr = Number(rs);
    const cc = Number(cs);
    const neighbours: Array<[number, number]> =
      o === 'h'
        ? [...(rr > 0 ? [[rr - 1, cc] as [number, number]] : []), ...(rr < room.boardRows ? [[rr, cc] as [number, number]] : [])]
        : [...(cc > 0 ? [[rr, cc - 1] as [number, number]] : []), ...(cc < room.boardCols ? [[rr, cc] as [number, number]] : [])];

    const givesCapture = neighbours.some(([br, bc]) => {
      const edges = boxEdges(br, bc);
      const present = edges.filter((e) => e === edge || claimed.has(e)).length;
      return present === 3;
    });

    if (givesCapture) {
      riskyEdges.push(edge);
    } else {
      safeEdges.push(edge);
    }
  }

  return { captureEdges: [...captureEdges].filter((e) => candidates.includes(e)), safeEdges, riskyEdges };
}

// 规则（与规则弹窗同源）+ Berlekamp 高阶策略 + 已计算的战术事实 → 提示词
export function buildPrompt(room: RoomState, me: PlayerSymbol, valid: string[]): string {
  const rulesText = GAME_RULES.map(
    (section) => `【${section.title}】\n${section.items.map((item) => `- ${item}`).join('\n')}`,
  ).join('\n');
  const strategyText = AI_STRATEGY.map(
    (section) => `【${section.title}】\n${section.items.map((item) => `- ${item}`).join('\n')}`,
  ).join('\n');
  const claimed = Object.entries(room.claimedEdges)
    .map(([edge, owner]) => `${edge}(${owner})`)
    .join(', ');
  const claimedText = claimed || '无';
  const boxes = Object.entries(room.claimedBoxes)
    .map(([box, owner]) => `${box}(${owner})`)
    .join(', ');
  const boxesText = boxes || '无';

  const analysis = analyzeBoard(room, valid);
  const list = (arr: string[], empty: string) => (arr.length ? arr.join(', ') : empty);
  const captureText = analysis.captureEdges.length
    ? analysis.captureEdges.join(', ')
    : '无';

  return [
    `你是点格棋（Dots and Boxes）顶尖高手，棋盘 ${room.boardRows}x${room.boardCols}，你执 ${me} 方。请依据以下规则、策略与精确的战术分析选出最佳一步。`,
    '',
    '== 游戏规则 ==',
    rulesText,
    '',
    '== 高阶策略（Berlekamp《The Dots-and-Boxes Game》）==',
    strategyText,
    '',
    '== 当前局面 ==',
    `第 ${room.roundNumber} 局，状态：${room.status}，轮到 ${room.currentTurn} 方（你）。`,
    `比分：A ${room.scores.A} : B ${room.scores.B}（你是 ${me} 方，你的得盒数为 ${room.scores[me]}）。`,
    `已占边：${claimedText}`,
    `已归属盒子：${boxesText}`,
    '',
    '== 战术分析（系统已为你精确计算）==',
    `可落的边（全部）：${valid.join(', ')}`,
    `立即得盒的边（落子即得 1 分并可继续行动）：${captureText}`,
    `安全边（落子后不会产生任何三边盒，对手无法立即得盒）：${list(analysis.safeEdges, '无')}`,
    `危险边（落子后对手立即得盒，仅在被迫开链时按牺牲原则选择）：${list(analysis.riskyEdges, '无')}`,
    '',
    '== 决策流程（严格按序）==',
    '1. 若"立即得盒的边"非空 → 选它。',
    '2. 否则若存在安全边 → 在安全边中选择：优先保留长链结构、避免制造半开短链、服务长链奇偶目标。',
    '3. 若只有危险边（被迫开链）→ 按让链/牺牲原则挑选：优先送出"2 盒短链"（硬心施舍）而非会形成可 double-dealing 的结构，并确保对手吃完后打开的下一条链对你有利。',
    '4. 输出限制不变。',
    '',
    '== 输出要求 ==',
    '只输出一个 JSON 对象：{"edge":"<从可落的边中选一条>"}，不要输出任何解释或其他内容。',
  ].join('\n');
}

// 各服务商「关闭思考」的参数形状不同；请求时全部下发（Qwen/vLLM、智谱 GLM、硅基流动、OpenRouter、OpenAI 推理系），
// 网关不认识的字段会返回 400/422，由 requestAiMove 的重试逻辑剔除参数后重发
function noThinkingHints(): Record<string, unknown> {
  return {
    chat_template_kwargs: { enable_thinking: false },
    thinking: { type: 'disabled' },
    enable_thinking: false,
    reasoning: { enabled: false, exclude: true },
    reasoning_effort: 'minimal',
  };
}

export async function requestAiMove(
  config: AiConfig,
  prompt: string,
  imageDataUrl: string | null,
  serverUrl: string,
): Promise<string> {
  // 按模型分级超时：已注入关闭思考开关的家族走 60s；reasoner/r1 等思考型模型给足推理时间（150s）
  const isThinkingModel = /reasoner|r1|thinking|deepseek/i.test(config.model);
  const timeoutMs = /qwen/i.test(config.model)
    ? 60_000
    : isThinkingModel
      ? 150_000
      : 90_000;
  const content: Array<{ type: string; text?: string; image_url?: { url: string } }> = [
    { type: 'text', text: prompt },
  ];
  if (imageDataUrl) {
    content.push({ type: 'image_url', image_url: { url: imageDataUrl } });
  }

  // 所有接入模型一律禁止思考：各服务商「关闭思考」参数形状不同，全部下发；
  // 网关不认识的字段返回 400/422 时，由下方重试逻辑剔除参数后重发
  const upstreamBody: Record<string, unknown> = {
    model: config.model,
    // 纯文本时发字符串 content，最大化对 DeepSeek/小模型等严格兼容端点的适配
    messages: [{ role: 'user', content: imageDataUrl ? content : prompt }],
    temperature: 0.2,
  };

  // 经游戏服务器中转：绕开浏览器扩展/网络环境对跨域 LLM 请求的拦截（服务器哑转发，不存储 Key）
  const relayUrl = `${serverUrl.replace(/\/+$/, '')}/ai/relay`;

  let lastError = new Error('未知错误');
  let lastStatus = 0;
  // 两次尝试：第一次带全套「禁止思考」参数；若网关对参数报 400/422，第二次剔除后重发
  for (let attempt = 0; attempt < 2; attempt++) {
    const body: Record<string, unknown> = { ...upstreamBody };
    // 第二次尝试：若上次是 400/422（网关不认识禁思考参数）则剔除参数重发；网络类失败则保留参数重试
    if (!(attempt > 0 && (lastStatus === 400 || lastStatus === 422))) {
      Object.assign(body, noThinkingHints());
    }
    const relayPayload = JSON.stringify({
      url: `${config.baseUrl.replace(/\/+$/, '')}/chat/completions`,
      key: config.apiKey,
      body,
    });

    const attemptController = new AbortController();
    const timer = window.setTimeout(() => attemptController.abort(), timeoutMs);
    try {
      const res = await fetch(relayUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: relayPayload,
        signal: attemptController.signal,
      });

      if (!res.ok) {
        lastStatus = res.status;
        let reason = `HTTP ${res.status}`;
        try {
          const err = (await res.json()) as { error?: { message?: string } };
          reason = err.error?.message ?? reason;
        } catch {
          // 保留默认原因
        }
        throw new Error(reason);
      }

      const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
      return data.choices?.[0]?.message?.content ?? '';
    } catch (e) {
      lastError = e instanceof Error ? e : new Error(String(e));
      if (attempt === 0) {
        await new Promise((resolve) => window.setTimeout(resolve, 1500));
      }
    } finally {
      window.clearTimeout(timer);
    }
  }
  throw lastError;
}

// 解析模型回复中的边：剥离思考段后，优先取 JSON 字段，退化为文本中的第一个匹配
export function parseEdgeReply(text: string, valid: string[]): string | null {
  const cleaned = text.replace(/<think>[\s\S]*?<\/think>/gi, '');
  const jsonMatch = cleaned.match(/"(?:edge|edgeId|edge_id)"\s*:\s*"([hv]-\d+-\d+)"/i);
  const looseMatch = cleaned.match(/\b([hv]-\d+-\d+)\b/);
  const edge = jsonMatch?.[1] ?? looseMatch?.[1] ?? null;
  return edge && valid.includes(edge) ? edge : null;
}

// 把棋盘绘制成 PNG（供视觉模型"看"局面）：点阵 + 已占边（蓝/橙）
export function drawBoardImage(room: RoomState): string | null {
  try {
    const cell = 56;
    const pad = 26;
    const canvas = document.createElement('canvas');
    canvas.width = pad * 2 + room.boardCols * cell;
    canvas.height = pad * 2 + room.boardRows * cell;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return null;
    }

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const colors: Record<PlayerSymbol, string> = { A: '#1677ff', B: '#ff6b35' };
    const x = (c: number) => pad + c * cell;
    const y = (r: number) => pad + r * cell;

    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    Object.entries(room.claimedEdges).forEach(([edge, owner]) => {
      const [orientation, rs, cs] = edge.split('-');
      ctx.strokeStyle = colors[owner];
      ctx.beginPath();
      if (orientation === 'h') {
        ctx.moveTo(x(Number(cs)), y(Number(rs)));
        ctx.lineTo(x(Number(cs) + 1), y(Number(rs)));
      } else {
        ctx.moveTo(x(Number(cs)), y(Number(rs)));
        ctx.lineTo(x(Number(cs)), y(Number(rs) + 1));
      }
      ctx.stroke();
    });

    ctx.fillStyle = '#1c2333';
    for (let r = 0; r <= room.boardRows; r += 1) {
      for (let c = 0; c <= room.boardCols; c += 1) {
        ctx.beginPath();
        ctx.arc(x(c), y(r), 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    return canvas.toDataURL('image/png');
  } catch {
    return null;
  }
}
