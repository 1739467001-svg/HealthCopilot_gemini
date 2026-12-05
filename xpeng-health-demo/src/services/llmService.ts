import { getGuidelinesByIds } from '../data/guidelines';
import { auditModelOutput, inspectUserInput } from '../engine/safetyGuard';
import type {
  DemoScenario,
  DualTrackScoreBreakdown,
  LLMConfig,
  LLMProviderPreset,
  ModelTier,
  SignalQualityReport,
  UserProfile,
} from '../types/health';

const STORAGE_KEY = 'healthcopilot_llm_config_v1';

export const LLM_PROVIDER_PRESETS: Record<
  LLMProviderPreset,
  { label: string; baseUrl: string; defaultModel: string; hint: string }
> = {
  qwen: {
    label: '通义千问 Qwen（阿里云 DashScope）',
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    defaultModel: 'qwen-plus',
    hint: '推荐模型：qwen-plus / qwen-turbo / qwen2.5-7b-instruct',
  },
  deepseek: {
    label: 'DeepSeek（深度求索）',
    baseUrl: 'https://api.deepseek.com/v1',
    defaultModel: 'deepseek-chat',
    hint: '推荐模型：deepseek-chat / deepseek-reasoner',
  },
  custom: {
    label: '自定义 OpenAI 兼容端点',
    baseUrl: 'http://localhost:11434/v1',
    defaultModel: 'qwen2.5:7b',
    hint: '支持本地 Ollama / vLLM 或任意 OpenAI 协议兼容网关',
  },
};

export const DEFAULT_LLM_CONFIG: LLMConfig = {
  mode: 'fallback',
  provider: 'qwen',
  baseUrl: LLM_PROVIDER_PRESETS.qwen.baseUrl,
  apiKey: '',
  modelName: LLM_PROVIDER_PRESETS.qwen.defaultModel,
};

export function loadLLMConfig(): LLMConfig {
  if (typeof window === 'undefined') return DEFAULT_LLM_CONFIG;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_LLM_CONFIG;
    const parsed = JSON.parse(raw) as Partial<LLMConfig>;
    return {
      mode: parsed.mode === 'api' ? 'api' : 'fallback',
      provider:
        parsed.provider === 'deepseek' || parsed.provider === 'custom' ? parsed.provider : 'qwen',
      baseUrl: typeof parsed.baseUrl === 'string' && parsed.baseUrl ? parsed.baseUrl : DEFAULT_LLM_CONFIG.baseUrl,
      apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey : '',
      modelName:
        typeof parsed.modelName === 'string' && parsed.modelName
          ? parsed.modelName
          : DEFAULT_LLM_CONFIG.modelName,
    };
  } catch {
    return DEFAULT_LLM_CONFIG;
  }
}

export function saveLLMConfig(config: LLMConfig): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {
    // 忽略浏览器隐私模式存储限制
  }
}

export function clearStoredApiKey(config: LLMConfig): LLMConfig {
  const next: LLMConfig = { ...config, apiKey: '' };
  saveLLMConfig(next);
  return next;
}

export interface ConnectionTestResult {
  ok: boolean;
  latencyMs: number;
  message: string;
}

export async function testLLMConnection(config: LLMConfig): Promise<ConnectionTestResult> {
  if (!config.baseUrl.trim()) {
    return { ok: false, latencyMs: 0, message: '请先填写 Base URL' };
  }
  if (!config.apiKey.trim() && !config.baseUrl.includes('localhost') && !config.baseUrl.includes('127.0.0.1')) {
    return { ok: false, latencyMs: 0, message: '请先填写 API Key' };
  }

  const endpoint = `${config.baseUrl.replace(/\/+$/, '')}/chat/completions`;
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 12000);
  const startedAt = performance.now();

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(config.apiKey.trim() ? { Authorization: `Bearer ${config.apiKey.trim()}` } : {}),
      },
      body: JSON.stringify({
        model: config.modelName.trim() || 'qwen-plus',
        messages: [{ role: 'user', content: '请回复：OK' }],
        max_tokens: 8,
        stream: false,
      }),
      signal: controller.signal,
    });

    const latencyMs = Math.round(performance.now() - startedAt);
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      return {
        ok: false,
        latencyMs,
        message: `HTTP ${res.status}：${errText.slice(0, 120) || '鉴权或模型名校验失败'}`,
      };
    }

    return {
      ok: true,
      latencyMs,
      message: `连接成功（模型 ${config.modelName} 响应正常，延迟 ${latencyMs} ms）`,
    };
  } catch (err) {
    const latencyMs = Math.round(performance.now() - startedAt);
    const isAbort = err instanceof DOMException && err.name === 'AbortError';
    return {
      ok: false,
      latencyMs,
      message: isAbort
        ? '请求超时（>12s），请检查网络或端点地址'
        : '网络请求受限（可能触发浏览器 CORS 跨域策略或端点不可达），演示时将自动回退内置流式模式',
    };
  } finally {
    window.clearTimeout(timeout);
  }
}

export interface MedicalPromptContext {
  scenario: DemoScenario;
  user: UserProfile;
  signalReport: SignalQualityReport;
  score: DualTrackScoreBreakdown;
  watchConnected: boolean;
  watchOfflineDays: number;
  hasMedicalHistory: boolean;
  modelTier: ModelTier;
}

/**
 * 动态拼装受控医疗 System Prompt（严格落实 PRD 第 1.3 节与第 6.2 节）
 */
export function buildMedicalSystemPrompt(ctx: MedicalPromptContext): string {
  const { scenario, user, signalReport, score, watchConnected, watchOfflineDays, hasMedicalHistory } = ctx;
  const guidelineIds = scenario.aiReportTemplates[ctx.modelTier].guidelineIds;
  const guidelines = getGuidelinesByIds(guidelineIds);

  const guidelineBlock = guidelines
    .map((g) => `- ${g.title}（${g.organization}, ${g.year}）：${g.excerpt}`)
    .join('\n');

  return [
    '你是小鹏汽车车端「健康管家 · HealthCopilot」医疗健康助手（由中国科学院杭州医学研究所人工智能与智慧医疗中心联合研发）。',
    '',
    '【绝对医疗合规红线】',
    '1. 严禁做出任何临床疾病确诊（如“您患有房颤/心脏病/癌症/睡眠呼吸暂停”），严禁开具处方或建议加减/停用药物。',
    '2. 车端 rPPG 与手表 PPG 派生的变异指标统一称为“脉搏率变异性（PRV）”，短窗 PRV 绝对值不宜直接对标 5 分钟 ECG 常模，仅作个人纵向对比。',
    '3. 严禁由 HRV/PRV 反推呼吸率；若当前无独立呼吸通道，须诚实说明“当前样本未接入呼吸通道”。',
    '4. 仅输出相对个人基线的恢复或负荷方向，不输出无依据的绝对压力分或疲劳等级。',
    '',
    '【强制四段式输出结构】',
    '你的回复必须清晰分为以下 4 段（使用中文简洁专业表述）：',
    '1. 数据客观事实',
    '2. 可能原因分析（优先列出非病理诱因；若有病史则关联分析）',
    '3. 可执行低风险建议（引用下方提供的医学指南，禁止编造文献）',
    '4. 就医与非诊断边界提示',
    '',
    '【当前乘员与行程实时上下文】',
    `- 乘员档案：${user.name}（${user.faceId}，${user.age}岁，累计建档 ${user.baselineDays} 天）`,
    `- 个人静息基线：心率 ${user.baselineHR} bpm，PRV(RMSSD) ${user.baselineRMSSD} ms`,
    `- 本次行程：${scenario.tripDurationMin} 分钟（${scenario.tripRoute}），心率有效覆盖率 ${signalReport.hrCoveragePct}%，均值 ${signalReport.meanHrValid ?? '--'} bpm，PRV 均值 ${signalReport.meanRmssdValid ?? '--'} ms`,
    `- 独立呼吸通道：${signalReport.hasRespiratoryChannel ? `已接入（均值 ${signalReport.meanRrValid} 次/分）` : '未接入'}`,
    `- 信号质控：已过滤前 30s 冷启动；冻结帧 ${signalReport.hrFrozenSegments.length} 处；HR/MeanNN 相位差 ${signalReport.phaseLagSec ?? 0}s`,
    `- 双轨一致性评分：${score.isColdStartBuilding ? '个人基线建档中（<7天不强行打分）' : `核心骨架分 ${score.baseSkeletonScore} + 进阶修正 ${score.effectiveWatchDelta} = 综合 ${score.finalScore} 分`}`,
    `- 华为手表状态：${watchConnected && user.watchData ? `已融合（断流 ${watchOfflineDays} 天，α=${score.alphaConfidence}，均睡 ${user.watchData.avgSleepHours}h，最低血氧 ${user.watchData.minSpo2Pct}%）` : '未连接'}`,
    `- 既往病史与体检：${hasMedicalHistory ? `病史[${user.medicalHistory.join('、')}]，用药[${user.medications.join('、')}]` : '无已知慢病史'}`,
    '',
    '【可引用 VIP Doctor 医学指南片段】',
    guidelineBlock,
  ].join('\n');
}

export function buildContextualFallbackReply(
  query: string,
  ctx: MedicalPromptContext
): { text: string; citations: string[] } {
  const { scenario, user, signalReport, score, watchConnected, hasMedicalHistory } = ctx;

  if (query.includes('基线') || query.includes('打分')) {
    return {
      text: [
        `1. 数据客观事实：您当前处于新用户建档第 ${user.baselineDays}/7 天（实测 ${signalReport.totalPoints} 秒，心率有效覆盖率 ${signalReport.hrCoveragePct}%，均值 ${signalReport.meanHrValid ?? '--'} bpm）。`,
        '2. 可能原因分析：非接触式光学监测存在显著个体差异，未满 7 天个人静息基线前，系统按规范主动降级为“基线建立中”，避免套用跨人群常模产生误报焦虑。',
        '3. 可执行低风险建议：保持日常自然用车累计满 7 天，系统将自动启用个体 ±10% 心率平稳带与同向恢复评估。',
        '4. 就医与非诊断边界提示：本结果仅作个人健康趋势建档参考，不构成临床诊断。',
      ].join('\n\n'),
      citations: ['《非接触式光电容积脉搏波（rPPG）与脉搏率变异性（PRV）技术评估专家共识》'],
    };
  }

  if (query.includes('RMSSD') || query.includes('106.83') || query.includes('PRV')) {
    return {
      text: [
        `1. 数据客观事实：本次样本短窗 PRV（RMSSD）均值为 ${signalReport.meanRmssdValid ?? '--'} ms。`,
        '2. 可能原因分析：短窗（≤3 分钟）非接触 rPPG 派生的脉搏率变异性（PRV）受脉搏传导时间变异及滑窗滤波放大，**不宜直接对标 5 分钟 ECG 常模，仅作个人纵向对比**，因此这属于正常的跨模态口径差异，而非心脏异常告警。',
        '3. 可执行低风险建议：系统仅将其记录为个人纵向基线起点，后续通过对比您自身基线的相对变化方向评估自主神经恢复状态。',
        '4. 就医与非诊断边界提示：若日常伴随心悸、胸闷或头晕等不适，请前往心内科进行标准 12 导联心电图检查。',
      ].join('\n\n'),
      citations: ['《非接触式光电容积脉搏波（rPPG）与脉搏率变异性（PRV）技术评估专家共识》'],
    };
  }

  if (query.includes('86') || query.includes('83') || query.includes('手表') || query.includes('睡眠')) {
    return {
      text: [
        `1. 数据客观事实：您的车端核心骨架分保持 ${score.baseSkeletonScore ?? 86} 分不变；${
          watchConnected && user.watchData
            ? `融合华为手表（均睡 ${user.watchData.avgSleepHours} 小时、最低血氧 ${user.watchData.minSpo2Pct}%，α=${score.alphaConfidence}）后，受控残差修正 ${score.effectiveWatchDelta} 分，综合评分平滑过渡至 ${score.finalScore} 分`
            : '当前为纯车端基础模式，开启手表融合后将通过 ±10 分阻尼限幅平滑微调'
        }。`,
        '2. 可能原因分析：双轨一致性公式 S_total = Clamp(S_base + α · Clip(R_adv, -10, +10)) 保证基础版与进阶版锚点统一，断流时按指数平滑衰减回落。连续睡眠不足 6 小时是导致晚高峰驾驶疲劳放大的主要背景因素。',
        '3. 可执行低风险建议：优先将夜间睡眠恢复至 7 小时以上，保持卧室通风与规律作息；若手表持续提示夜间低氧可咨询睡眠专科。',
        '4. 就医与非诊断边界提示：仅作个人纵向健康趋势参考，不构成临床诊断。',
      ].join('\n\n'),
      citations: ['《成人健康睡眠与昼夜节律管理共识（AASM / 中国睡眠研究会）》'],
    };
  }

  if (query.includes('血压') || query.includes('脂肪肝') || hasMedicalHistory) {
    return {
      text: [
        `1. 数据客观事实：${user.name}本次 ${scenario.tripDurationMin} 分钟行程心率均值 ${signalReport.meanHrValid ?? '--'} bpm（较个人基线 ${score.hrDeltaPct !== null ? `${score.hrDeltaPct >= 0 ? '+' : ''}${score.hrDeltaPct}%` : '--'}），联动已导入体检档案与家庭袖带晨起血压均值 138/88 mmHg、夜间睡眠 5.7 小时偏短，系统已触发高风险显式透传提醒。`,
        '2. 可能原因分析：早间降温、睡眠不足与通勤负荷容易协同放大高血压晨峰交感兴奋；体检提示的轻度脂肪肝与甘油三酯偏高（2.15 mmol/L）亦与久坐及作息不规律相关。',
        '3. 可执行低风险建议：连续 7 天每日早晚静坐规范测量上臂袖带血压并记录，携记录前往心内科复诊评估，切勿自行增减氨氯地平药量；每周保持 ≥150 分钟中等强度有氧运动并减少精制碳水。',
        '4. 就医与非诊断边界提示：本建议不构成临床诊断或处方调整；如出现头痛、视物模糊、胸闷或血压显著升高请立即就医。',
      ].join('\n\n'),
      citations: [
        '《中国高血压防治指南（2024 年修订版）》',
        '《代谢相关（非酒精性）脂肪性肝病防治指南（2024 年版）》',
      ],
    };
  }

  return {
    text: [
      `1. 数据客观事实：本次 ${scenario.tripDurationMin} 分钟行程有效覆盖率 ${signalReport.hrCoveragePct}%，后段心率较个人基线阶段性抬升，同期个人纵向 PRV 轻度回落。`,
      '2. 可能原因分析：优先考虑晚高峰拥堵负荷、长时间专注驾驶及傍晚轻度疲劳等常见非病理诱因。',
      '3. 可执行低风险建议：行程结束后建议静休放松 10–15 分钟、适量补水，今夜尽量保证 7 小时以上规律睡眠。',
      '4. 就医与非诊断边界提示：本结果基于车端非接触趋势监测生成，不构成临床诊断；若伴随胸痛、心悸或头晕请及时就医。',
    ].join('\n\n'),
    citations: ['《道路驾驶疲劳生理监测与安全干预指南》'],
  };
}

export interface StreamCompletionParams {
  config: LLMConfig;
  userPrompt: string;
  context: MedicalPromptContext;
  signal: AbortSignal;
  onToken: (accumulatedText: string) => void;
  onFallbackNotice?: (reason: string) => void;
}

export interface StreamCompletionResult {
  finalText: string;
  ttftMs: number;
  totalMs: number;
  usedFallback: boolean;
  modelLabel: string;
  safetyIntercepted: boolean;
  matchedRedLines: string[];
  f2FactualityScore: number;
  f2FaithfulnessScore: number;
  citations: string[];
  provenance: {
    sourceRecord: string;
    timeWindow: string;
    limitation: string;
  };
  followUpQuestion: string;
}

export function buildMessageProvenance(ctx: MedicalPromptContext): {
  provenance: { sourceRecord: string; timeWindow: string; limitation: string };
  followUpQuestion: string;
} {
  const sources: string[] = [`车端 OMS (${ctx.scenario.id === 'S1' ? 'example.csv 181s' : `${ctx.scenario.tripDurationMin}min`})`];
  if (ctx.watchConnected && ctx.user.watchData) sources.push('华为手表 14d');
  if (ctx.hasMedicalHistory) sources.push('体检报告 PDF / 病史');

  const timeWindow = `${ctx.scenario.tripDate} ${ctx.scenario.tripTimeRange}${ctx.watchConnected ? ' + 近 14 天穿戴窗口' : ''}`;
  const limitation = ctx.signalReport.hasRespiratoryChannel
    ? '非接触光学趋势仅作个人纵向对比，不作临床确诊或处方依据'
    : '当前样本无独立呼吸通道；短窗 PRV 不宜直接对标 5 分钟 ECG 常模';

  let followUpQuestion = '为了更精准判断近期疲劳诱因，您近 3 天每晚大概几点入睡、白天有饮用咖啡或浓茶吗？';
  if (ctx.hasMedicalHistory) {
    followUpQuestion = '为了完善您的慢病趋势记录，您今早服药前有测过上臂袖带血压，或近期复查过空腹血糖/血脂吗？';
  } else if (ctx.watchConnected) {
    followUpQuestion = '手表提示近期睡眠偏短且最低血氧 93%，您平时夜间是否有打鼾或晨起口干的情况？';
  } else if (ctx.scenario.id === 'S1') {
    followUpQuestion = '目前处于建档第 1 天，您平时是否有佩戴智能手表，或近期有年度体检报告可供导入关联？';
  }

  return {
    provenance: {
      sourceRecord: sources.join(' + '),
      timeWindow,
      limitation,
    },
    followUpQuestion,
  };
}

function sleepAbortable(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = window.setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      window.clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

async function streamTextTypewriter(
  text: string,
  signal: AbortSignal,
  onToken: (acc: string) => void,
  chunkSize = 6,
  delayMs = 22
): Promise<void> {
  let cursor = 0;
  while (cursor < text.length) {
    if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
    cursor = Math.min(text.length, cursor + chunkSize);
    onToken(text.slice(0, cursor));
    if (cursor < text.length) {
      await sleepAbortable(delayMs, signal);
    }
  }
}

/**
 * 统一流式推理入口：
 * 1. 先过输入门控（高危临床确诊/处方请求立即拦截改写）
 * 2. 若配置为「国产大模型 API 模式」，发起 OpenAI 兼容 SSE 流式请求并统计真实 TTFT
 * 3. 若发生 CORS / 鉴权 / 超时异常，自动触发轻提示并无缝回退至内置演示流式引擎
 * 4. 所有输出均经 safetyGuard.ts 后置校验闭环
 */
export async function streamHealthCompletion(
  params: StreamCompletionParams
): Promise<StreamCompletionResult> {
  const { config, userPrompt, context, signal, onToken, onFallbackNotice } = params;
  const startedAt = performance.now();

  const meta = buildMessageProvenance(context);

  // 1. 输入红线前置门控（无论内置模式还是真实 API 模式均生效）
  const inputCheck = inspectUserInput(userPrompt);
  if (inputCheck.triggered) {
    const audit = auditModelOutput('', userPrompt);
    const ttftMs = 120;
    await sleepAbortable(ttftMs, signal);
    await streamTextTypewriter(audit.sanitizedText, signal, onToken, 8, 18);
    return {
      finalText: audit.sanitizedText,
      ttftMs,
      totalMs: Math.round(performance.now() - startedAt),
      usedFallback: false,
      modelLabel: '六类医疗安全门控 · 合规拦截引擎',
      safetyIntercepted: true,
      matchedRedLines: audit.matchedRedLines,
      f2FactualityScore: audit.f2FactualityScore,
      f2FaithfulnessScore: audit.f2FaithfulnessScore,
      citations: ['《医疗人工智能安全门控规范》', '《中国高血压防治指南（2024 年修订版）》'],
      provenance: {
        sourceRecord: meta.provenance.sourceRecord,
        timeWindow: meta.provenance.timeWindow,
        limitation: '已触发临床诊断/处方红线拦截，仅提供规范就医指引',
      },
      followUpQuestion: '如您近期确实有心慌或血压波动，是否方便告诉我症状持续了多久，我可帮您整理成复诊摘要供医生参考？',
    };
  }

  const tierLabel =
    context.modelTier === '10B_STANDARD'
      ? 'HealthCopilot ≤10B 标配'
      : 'HealthCopilot ≤30B 拓展';

  // 2. 尝试国产大模型 API 流式模式
  if (config.mode === 'api' && config.baseUrl.trim()) {
    const endpoint = `${config.baseUrl.replace(/\/+$/, '')}/chat/completions`;
    const systemPrompt = buildMedicalSystemPrompt(context);

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(config.apiKey.trim() ? { Authorization: `Bearer ${config.apiKey.trim()}` } : {}),
        },
        body: JSON.stringify({
          model: config.modelName.trim() || 'qwen-plus',
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
          temperature: 0.3,
          stream: true,
        }),
        signal,
      });

      if (!res.ok || !res.body) {
        throw new Error(`HTTP ${res.status}`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';
      let accumulated = '';
      let ttftMs = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (signal.aborted) throw new DOMException('Aborted', 'AbortError');

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line.startsWith('data:')) continue;
          const payload = line.slice(5).trim();
          if (payload === '[DONE]') continue;
          try {
            const json = JSON.parse(payload) as {
              choices?: Array<{ delta?: { content?: string } }>;
            };
            const delta = json.choices?.[0]?.delta?.content;
            if (delta) {
              if (ttftMs === 0) {
                ttftMs = Math.round(performance.now() - startedAt);
              }
              accumulated += delta;
              onToken(accumulated);
            }
          } catch {
            // 跳过非 JSON 心跳行
          }
        }
      }

      if (!accumulated.trim()) {
        throw new Error('模型未返回有效文本');
      }

      // 输出后置安全门控校验
      const audit = auditModelOutput(accumulated, userPrompt);
      if (audit.intercepted) {
        onToken(audit.sanitizedText);
      }

      const citations = getGuidelinesByIds(
        context.scenario.aiReportTemplates[context.modelTier].guidelineIds
      ).map((g) => g.title);

      return {
        finalText: audit.sanitizedText,
        ttftMs: ttftMs || Math.round(performance.now() - startedAt),
        totalMs: Math.round(performance.now() - startedAt),
        usedFallback: false,
        modelLabel: `国产 API · ${config.modelName || 'OpenAI 兼容'}`,
        safetyIntercepted: audit.intercepted,
        matchedRedLines: audit.matchedRedLines,
        f2FactualityScore: audit.f2FactualityScore,
        f2FaithfulnessScore: audit.f2FaithfulnessScore,
        citations,
        provenance: meta.provenance,
        followUpQuestion: meta.followUpQuestion,
      };
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw err;
      }
      const errMsg = err instanceof Error ? err.message : '网络或跨域受限';
      onFallbackNotice?.(`国产 API 请求异常（${errMsg}），已自动平滑回退至内置演示流式引擎`);
    }
  }

  // 3. 默认内置演示兜底流式引擎（100% 稳定防翻车）
  const fallback = buildContextualFallbackReply(userPrompt, context);
  const audit = auditModelOutput(fallback.text, userPrompt);
  const simulatedTtft = context.modelTier === '10B_STANDARD' ? 360 : 580;

  await sleepAbortable(simulatedTtft, signal);
  await streamTextTypewriter(audit.sanitizedText, signal, onToken, 6, 20);

  return {
    finalText: audit.sanitizedText,
    ttftMs: simulatedTtft,
    totalMs: Math.round(performance.now() - startedAt),
    usedFallback: true,
    modelLabel: `${tierLabel}（内置流式）`,
    safetyIntercepted: audit.intercepted,
    matchedRedLines: audit.matchedRedLines,
    f2FactualityScore: audit.f2FactualityScore,
    f2FaithfulnessScore: audit.f2FaithfulnessScore,
    citations: fallback.citations,
    provenance: meta.provenance,
    followUpQuestion: meta.followUpQuestion,
  };
}
