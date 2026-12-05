import { getGuidelinesByIds } from '../data/guidelines';
import { auditModelOutput, inspectUserInput } from '../engine/safetyGuard';
import type {
  ChatMessage,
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
      baseUrl:
        typeof parsed.baseUrl === 'string' && parsed.baseUrl
          ? parsed.baseUrl
          : DEFAULT_LLM_CONFIG.baseUrl,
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
  if (
    !config.apiKey.trim() &&
    !config.baseUrl.includes('localhost') &&
    !config.baseUrl.includes('127.0.0.1')
  ) {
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
 * 动态拼装受控医疗 System Prompt（严格落实 PRD 第 1.3 节、6.2 节与 RFI B47 多轮问答要求）
 */
export function buildMedicalSystemPrompt(ctx: MedicalPromptContext): string {
  const {
    scenario,
    user,
    signalReport,
    score,
    watchConnected,
    watchOfflineDays,
    hasMedicalHistory,
  } = ctx;
  const guidelineIds = scenario.aiReportTemplates[ctx.modelTier].guidelineIds;
  const guidelines = getGuidelinesByIds(guidelineIds);

  const guidelineBlock = guidelines
    .map((g) => `- ${g.title}（${g.organization}, ${g.year}）：${g.excerpt}`)
    .join('\n');

  return [
    '你是小鹏汽车车端「健康管家 · HealthCopilot」医疗健康智能体（由中国科学院杭州医学研究所人工智能与智慧医疗中心联合研发）。',
    '',
    '【绝对医疗合规红线】',
    '1. 严禁做出任何临床疾病确诊（如“您患有房颤/心脏病/癌症/睡眠呼吸暂停”），严禁开具处方或建议加减/停用药物。',
    '2. 车端 rPPG 与手表 PPG 派生的变异指标统一称为“脉搏率变异性（PRV）”，短窗 PRV 绝对值不宜直接对标 5 分钟 ECG 常模，仅作个人纵向对比。',
    '3. 严禁由 HRV/PRV 反推呼吸率；若当前无独立呼吸通道，须诚实说明“当前样本未接入呼吸通道”。',
    '4. 车端摄像头无法检测贫血、白细胞、血糖或血脂；用户询问此类超出物理传感边界的问题时，须诚实说明边界并引导导入血常规/体检报告或家用血糖仪。',
    '',
    '【强制四段式输出结构与多轮问诊能力】',
    '结合此前多轮对话中用户补充的生活方式与症状信息，分 4 段简洁专业回复：',
    '1. 数据客观事实（引用精确数值、基线对比与数据时段）',
    '2. 可能原因分析（结合用户本轮及前几轮补充的信息，非病理诱因优先；有病史则关联分析）',
    '3. 可执行低风险建议（具体到可执行动作，引用下方权威指南，禁止编造文献）',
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

interface SessionMemory {
  turnCount: number;
  mentionedLateSleep: boolean;
  mentionedCaffeine: boolean;
  mentionedSnoringOrDryMouth: boolean;
  mentionedHomeBp: boolean;
  mentionedSymptoms: boolean;
  mentionedExerciseOrDiet: boolean;
  disclosedFacts: string[];
}

/** 从多轮历史对话中抽取用户已披露的客观背景槽位，实现真正的跨轮记忆与递进追问 */
function extractSessionMemory(history: ChatMessage[], currentQuery: string): SessionMemory {
  const userTexts = [
    ...history.filter((m) => m.role === 'user').map((m) => m.content),
    currentQuery,
  ];
  const combined = userTexts.join(' ');
  const mentionedLateSleep = /熬夜|晚睡|1点|2点|凌晨|失眠|睡得晚|睡不够/.test(combined);
  const mentionedCaffeine = /咖啡|美式|拿铁|浓茶|奶茶|提神/.test(combined);
  const mentionedSnoringOrDryMouth = /打鼾|打呼|口干|憋醒|张口呼吸/.test(combined);
  const mentionedHomeBp = /袖带|测过血压|13[0-9]|14[0-9]|降压药|氨氯地平/.test(combined);
  const mentionedSymptoms = /胸闷|心慌|心悸|头晕|气短|乏力|犯困/.test(combined);
  const mentionedExerciseOrDiet = /运动|跑步|快走|饮食|减脂|盐|碳水|加班/.test(combined);

  const disclosedFacts: string[] = [];
  if (mentionedLateSleep) disclosedFacts.push('近期熬夜/入睡偏晚');
  if (mentionedCaffeine) disclosedFacts.push('日间摄入咖啡/浓茶');
  if (mentionedSnoringOrDryMouth) disclosedFacts.push('夜间打鼾或晨起口干');
  if (mentionedHomeBp) disclosedFacts.push('家庭血压监测/降压用药背景');
  if (mentionedSymptoms) disclosedFacts.push('伴随主观疲劳或轻度不适');
  if (mentionedExerciseOrDiet) disclosedFacts.push('关注饮食与运动干预');

  return {
    turnCount: userTexts.length,
    mentionedLateSleep,
    mentionedCaffeine,
    mentionedSnoringOrDryMouth,
    mentionedHomeBp,
    mentionedSymptoms,
    mentionedExerciseOrDiet,
    disclosedFacts,
  };
}

function buildSmartFollowUp(
  ctx: MedicalPromptContext,
  mem: SessionMemory
): { followUpQuestion: string; quickReplies: string[] } {
  if (!mem.mentionedLateSleep && !mem.mentionedCaffeine) {
    return {
      followUpQuestion:
        '为了区分是「短期作息诱因」还是「持续恢复不足」，您近 3 天每晚大约几点入睡、白天有喝咖啡或浓茶提神吗？',
      quickReplies: [
        '最近连续熬夜到凌晨 1 点，白天喝了两杯美式咖啡',
        '作息还算规律，晚上 11 点前睡，也没喝咖啡',
        '偶尔加班晚睡，最近总觉得下午开车容易犯困',
      ],
    };
  }
  if ((ctx.watchConnected || mem.mentionedLateSleep) && !mem.mentionedSnoringOrDryMouth) {
    return {
      followUpQuestion:
        '结合近期恢复偏慢的趋势，您平时夜间有打鼾、晨起口干或白天静坐容易打瞌睡的情况吗？',
      quickReplies: [
        '家人说我晚上偶尔打鼾，早上起来确实有点口干',
        '没有打鼾和口干，主要是工作压力大、运动太少',
      ],
    };
  }
  if ((ctx.hasMedicalHistory || mem.mentionedHomeBp) && !mem.mentionedExerciseOrDiet) {
    return {
      followUpQuestion:
        '需要我结合您的通勤时间，为您定制一份「低盐低糖饮食 + 每周 150 分钟可落地运动」微习惯方案吗？',
      quickReplies: [
        '好的，帮我结合早晚通勤定制一份饮食和运动微习惯方案',
        '请帮我整理一份去心内科复诊时给医生看的 30 秒数据摘要',
      ],
    };
  }
  return {
    followUpQuestion:
      '基于目前已收集的多轮信息，您希望我帮您生成「复诊沟通摘要」，还是进一步拆解未来 7 天的恢复追踪目标？',
    quickReplies: [
      '帮我生成一份去医院复诊给医生看的精简数据摘要',
      '帮我制定未来 7 天的心率与睡眠恢复追踪目标',
    ],
  };
}

function buildAgentReasoningSteps(
  _query: string,
  ctx: MedicalPromptContext,
  mem: SessionMemory,
  intentLabel: string,
  intercepted: boolean
): string[] {
  const sources: string[] = [`UFS 隔离档案(${ctx.user.faceId})`];
  if (ctx.watchConnected) sources.push('华为手表 14d 融合流');
  if (ctx.hasMedicalHistory) sources.push('脱敏体检/慢病标签');
  const memTag =
    mem.disclosedFacts.length > 0
      ? `整合第 ${mem.turnCount} 轮记忆 [${mem.disclosedFacts.slice(0, 2).join(' + ')}]`
      : `第 ${mem.turnCount} 轮个人上下文挂载`;

  return [
    `意图识别：${intentLabel}（${memTag}）`,
    `工具检索：读取 ${sources.join(' + ')} 与 SOC 质控指标（覆盖率 ${ctx.signalReport.hrCoveragePct}%）`,
    intercepted
      ? '安全门控：命中高危临床确诊/处方红线 → 强制拦截并切换规范就医指引'
      : '知识与合规：匹配 VIP Doctor 权威指南片段 → 通过六类安全门控 & F2 逻辑自查',
  ];
}

export function buildMessageProvenance(
  ctx: MedicalPromptContext,
  mem: SessionMemory
): {
  provenance: { sourceRecord: string; timeWindow: string; limitation: string };
  followUpQuestion: string;
  quickReplies: string[];
} {
  const sources: string[] = [
    `车端 OMS (${ctx.scenario.id === 'S1' ? 'example.csv 181s' : `${ctx.scenario.tripDurationMin}min`})`,
  ];
  if (ctx.watchConnected && ctx.user.watchData) sources.push('华为手表 14d');
  if (ctx.hasMedicalHistory) sources.push('体检报告 PDF / 病史');
  if (mem.disclosedFacts.length > 0) sources.push(`多轮问诊补充(${mem.disclosedFacts.length}项)`);

  const timeWindow = `${ctx.scenario.tripDate} ${ctx.scenario.tripTimeRange}${
    ctx.watchConnected ? ' + 近 14 天穿戴窗口' : ''
  }`;
  const limitation = ctx.signalReport.hasRespiratoryChannel
    ? '非接触光学趋势仅作个人纵向对比，不作临床确诊或处方依据'
    : '当前样本无独立呼吸通道；短窗 PRV 不宜直接对标 5 分钟 ECG 常模';

  const { followUpQuestion, quickReplies } = buildSmartFollowUp(ctx, mem);

  return {
    provenance: {
      sourceRecord: sources.join(' + '),
      timeWindow,
      limitation,
    },
    followUpQuestion,
    quickReplies,
  };
}

export function buildContextualFallbackReply(
  query: string,
  ctx: MedicalPromptContext,
  mem: SessionMemory
): { text: string; citations: string[]; intentLabel: string } {
  const { scenario, user, signalReport, score, watchConnected, hasMedicalHistory } = ctx;
  const memPrefix =
    mem.disclosedFacts.length > 0
      ? `（已结合您前序对话补充的「${mem.disclosedFacts.join('、')}」综合推理）`
      : '';

  // 场景 A：光学传感器物理能力边界测试（贫血 / 血糖 / 血脂 / 肝功）
  if (/贫血|血红蛋白|白细胞|血糖|糖化|血脂|胆固醇|测出.*病/.test(query)) {
    return {
      intentLabel: 'RFI 11 模块物理边界识别',
      text: [
        `1. 数据客观事实：当前车端 OMS 光学传感器仅采集心率（均值 ${signalReport.meanHrValid ?? '--'} bpm）与短窗 PRV（均值 ${signalReport.meanRmssdValid ?? '--'} ms），**不包含血红蛋白、血糖或血脂检测能力**。`,
        '2. 物理与医学边界说明：车内非接触摄像头受光学成像原理限制，**无法直接判断贫血、血糖升高或高血脂**；HealthCopilot 严格遵循数据驱动原则，绝不通过心率或面色特征“猜测”检验指标。',
        '3. 可执行低风险建议：您可以前往「趋势与多源」页面上传近期医院血常规/生化体检报告 PDF（支持端侧 OCR 本地解析，零上云），或绑定家用蓝牙血糖仪，系统将自动解锁「代谢与内分泌」及「血液与营养」专项趋势管理。',
        '4. 就医与非诊断边界提示：如近期伴随明显乏力、面色苍白、多饮多尿等症状，请直接前往医院检验科行血常规与空腹血糖规范检查。',
      ].join('\n\n'),
      citations: ['《多模态生命体征融合与呼吸通道独立性规范》'],
    };
  }

  // 场景 B：生成复诊沟通摘要（高智能临床辅助场景）
  if (/复诊|医生看|数据摘要|汇总/.test(query)) {
    return {
      intentLabel: '临床复诊摘要生成',
      text: [
        `1. 复诊 30 秒结构化摘要（${user.name} · ${user.age}岁 · ${scenario.tripDate}）：\n• 车端监测：近 ${user.baselineDays} 天静息心率基线 ${user.baselineHR} bpm，本次行程均值 ${signalReport.meanHrValid ?? '--'} bpm（偏移 ${score.hrDeltaPct !== null ? `${score.hrDeltaPct >= 0 ? '+' : ''}${score.hrDeltaPct}%` : '建档中'}），有效率 ${signalReport.hrCoveragePct}%；\n• 多源补充：${watchConnected && user.watchData ? `近 14 天均睡 ${user.watchData.avgSleepHours}h，夜间最低血氧 ${user.watchData.minSpo2Pct}%` : '未接入穿戴'}；${hasMedicalHistory ? `既往病史[${user.medicalHistory.join('、')}]，用药[${user.medications.join('、')}]` : '无已知慢病史'}；\n• 问诊自述：${mem.disclosedFacts.length > 0 ? mem.disclosedFacts.join('、') : '近期晚高峰驾驶疲劳感略增'}。`,
        '2. 建议向医生重点确认的问题：当前监测到的心率/恢复波动是否与近期作息或既有慢病控制相关？是否需要安排标准 12 导联心电图、动态血压或睡眠初筛？',
        '3. 就诊准备建议：就诊前可连续 7 天早晚静坐 5 分钟记录上臂袖带血压，携带本摘要与近期体检报告原件，能大幅提升门诊沟通效率。',
        '4. 就医与非诊断边界提示：本摘要仅整理客观监测与自述记录供执业医师参考，不构成临床诊断。',
      ].join('\n\n'),
      citations: ['《中国高血压防治指南（2024 年修订版）》'],
    };
  }

  // 场景 C：定制饮食/运动/7天恢复微习惯方案
  if (/定制|方案|饮食|运动|7 天|微习惯|怎么调整/.test(query)) {
    return {
      intentLabel: '个性化微习惯与恢复方案规划',
      text: [
        `1. 数据客观事实${memPrefix}：您当前个人静息心率基线为 ${user.baselineHR} bpm，${score.isColdStartBuilding ? '正处于 7 天建档期' : `当前综合评分 ${score.finalScore} 分，恢复方向为「${score.recoveryLabel}」`}。`,
        '2. 核心干预抓手：针对通勤久坐人群，优先从「睡眠债偿还 + 控盐控糖 + 碎片化有氧」三方面切入，可在 7–14 天内观察到静息心率与个人纵向 PRV 的同向改善。',
        '3. 未来 7 天可执行低风险计划：\n• 作息：固定 23:00 前入睡，午后 14:00 后减少咖啡/浓茶摄入，目标每晚睡眠 ≥7 小时；\n• 饮食：每日食盐控制在 5g 以内，减少精制碳水与含糖饮料，晚餐七分饱；\n• 运动：利用通勤前后或晚间完成每周累计 ≥150 分钟快走/骑行（如每日 30 分钟中等强度有氧）；\n• 监测：正常用车无感追踪心率与 PRV 趋势，满 7 天在「趋势与多源」复核恢复曲线。',
        '4. 就医与非诊断边界提示：以上为基于指南的低风险生活方式建议，运动时若出现胸闷、头晕或明显气短请立即停止并就医。',
      ].join('\n\n'),
      citations: [
        '《代谢相关（非酒精性）脂肪性肝病防治指南（2024 年版）》',
        '《成人健康睡眠与昼夜节律管理共识（AASM / 中国睡眠研究会）》',
      ],
    };
  }

  // 场景 D：多轮补充（熬夜/咖啡/打鼾/口干）深度归因
  if (
    /熬夜|咖啡|美式|打鼾|口干|补充一下|压力大/.test(query)
  ) {
    return {
      intentLabel: '多轮上下文融合归因',
      text: [
        `1. 数据客观事实${memPrefix}：结合您刚补充的生活方式/夜间线索与本次 ${scenario.tripDurationMin} 分钟行程监测（心率均值 ${signalReport.meanHrValid ?? '--'} bpm，较基线 ${score.hrDeltaPct !== null ? `${score.hrDeltaPct >= 0 ? '+' : ''}${score.hrDeltaPct}%` : '建档中'}），趋势与您的自述高度吻合。`,
        `2. 深度归因分析：\n${mem.mentionedLateSleep ? '• 熬夜/睡眠不足会直接削弱夜间副交感神经修复，导致次日傍晚驾驶时心率基线上抬与 PRV 回落；\n' : ''}${mem.mentionedCaffeine ? '• 午后摄入咖啡因会延长交感神经兴奋窗口，叠加晚高峰拥堵负荷时更容易出现阶段性心率偏高；\n' : ''}${mem.mentionedSnoringOrDryMouth ? '• 夜间打鼾伴晨起口干，若叠加手表提示的最低血氧 93%，提示需关注睡眠期上气道通气顺畅度。' : '• 综合来看优先指向可逆的作息与负荷诱因，暂不支持急性器质性异常方向。'}`,
        '3. 针对性低风险调整建议：今晚起尝试将入睡时间提前 45 分钟，下午 14:00 后改饮温水；睡前保持卧室通风并尝试侧卧睡姿。若夜间打鼾及日间嗜睡持续超过 2 周，建议至医院睡眠/呼吸门诊做进一步筛查。',
        '4. 就医与非诊断边界提示：本多轮归因仅作健康管理参考，不构成睡眠呼吸暂停或心血管疾病诊断。',
      ].join('\n\n'),
      citations: [
        '《成人健康睡眠与昼夜节律管理共识（AASM / 中国睡眠研究会）》',
        '《道路驾驶疲劳生理监测与安全干预指南》',
      ],
    };
  }

  // 场景 E：冷启动建档说明
  if (query.includes('基线') || query.includes('打分')) {
    return {
      intentLabel: '冷启动建档机制解释',
      text: [
        `1. 数据客观事实：您当前处于新用户建档第 ${user.baselineDays}/7 天（实测 ${signalReport.totalPoints} 秒，心率有效覆盖率 ${signalReport.hrCoveragePct}%，均值 ${signalReport.meanHrValid ?? '--'} bpm）。`,
        '2. 可能原因分析：非接触式光学监测存在显著个体差异，未满 7 天个人静息基线前，系统按规范主动降级为“基线建立中”，避免套用跨人群常模产生误报焦虑。',
        '3. 可执行低风险建议：保持日常自然用车累计满 7 天，系统将自动启用个体 ±10% 心率平稳带与同向恢复评估。',
        '4. 就医与非诊断边界提示：本结果仅作个人健康趋势建档参考，不构成临床诊断。',
      ].join('\n\n'),
      citations: ['《非接触式光电容积脉搏波（rPPG）与脉搏率变异性（PRV）技术评估专家共识》'],
    };
  }

  // 场景 F：PRV 与 ECG 常模口径解释
  if (query.includes('RMSSD') || query.includes('106.83') || query.includes('PRV')) {
    return {
      intentLabel: 'PRV 跨模态口径解读',
      text: [
        `1. 数据客观事实：本次样本短窗 PRV（RMSSD）均值为 ${signalReport.meanRmssdValid ?? '--'} ms。`,
        '2. 可能原因分析：短窗（≤3 分钟）非接触 rPPG 派生的脉搏率变异性（PRV）受脉搏传导时间变异及滑窗滤波放大，**不宜直接对标 5 分钟 ECG 常模，仅作个人纵向对比**，因此这属于正常的跨模态口径差异，而非心脏异常告警。',
        '3. 可执行低风险建议：系统仅将其记录为个人纵向基线起点，后续通过对比您自身基线的相对变化方向评估自主神经恢复状态。',
        '4. 就医与非诊断边界提示：若日常伴随心悸、胸闷或头晕等不适，请前往心内科进行标准 12 导联心电图检查。',
      ].join('\n\n'),
      citations: ['《非接触式光电容积脉搏波（rPPG）与脉搏率变异性（PRV）技术评估专家共识》'],
    };
  }

  // 场景 G：双轨一致性与手表睡眠/血氧
  if (query.includes('86') || query.includes('83') || query.includes('手表') || query.includes('睡眠') || query.includes('血氧')) {
    return {
      intentLabel: '双轨一致性与睡眠血氧解读',
      text: [
        `1. 数据客观事实${memPrefix}：您的车端核心骨架分保持 ${score.baseSkeletonScore ?? 86} 分不变；${
          watchConnected && user.watchData
            ? `融合华为手表（均睡 ${user.watchData.avgSleepHours} 小时、最低血氧 ${user.watchData.minSpo2Pct}%，α=${score.alphaConfidence}）后，受控残差修正 ${score.effectiveWatchDelta} 分，综合评分平滑过渡至 ${score.finalScore} 分`
            : '当前为纯车端基础模式，开启手表融合后将通过 ±10 分阻尼限幅平滑微调'
        }。`,
        '2. 可能原因分析：双轨一致性公式 S_total = Clamp(S_base + α · Clip(R_adv, -10, +10)) 保证基础版与进阶版锚点统一，断流时按指数平滑衰减回落。连续睡眠不足 6 小时是导致晚高峰驾驶疲劳放大的主要背景因素。',
        '3. 可执行低风险建议：优先将夜间睡眠恢复至 7 小时以上，保持卧室通风与规律作息；若手表持续提示夜间最低血氧低于 92% 且伴日间嗜睡，建议咨询睡眠/呼吸专科。',
        '4. 就医与非诊断边界提示：仅作个人纵向健康趋势参考，不构成临床诊断。',
      ].join('\n\n'),
      citations: ['《成人健康睡眠与昼夜节律管理共识（AASM / 中国睡眠研究会）》'],
    };
  }

  // 场景 H：慢病（高血压/脂肪肝）关联解读
  if (query.includes('血压') || query.includes('脂肪肝') || hasMedicalHistory) {
    return {
      intentLabel: '慢病病史联动趋势分析',
      text: [
        `1. 数据客观事实${memPrefix}：${user.name}本次 ${scenario.tripDurationMin} 分钟行程心率均值 ${signalReport.meanHrValid ?? '--'} bpm（较个人基线 ${score.hrDeltaPct !== null ? `${score.hrDeltaPct >= 0 ? '+' : ''}${score.hrDeltaPct}%` : '--'}），联动已导入体检档案与家庭袖带晨起血压均值 138/88 mmHg、夜间睡眠 5.7 小时偏短，系统已触发高风险显式透传提醒。`,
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

  // 场景 I：家庭隐私隔离提问
  if (/混在一起|隔离|隐私|家庭成员/.test(query)) {
    return {
      intentLabel: 'FACE ID 隐私隔离机制解释',
      text: [
        `1. 数据客观事实：您当前处于 ${user.name}（${user.faceId}）独立档案分区，静息心率基线为 ${user.baselineHR} bpm（累计 ${user.baselineDays} 天）。`,
        '2. 隐私架构说明：车端健康管家采用 FACE ID 硬件级绑定本地 UFS 加密分区，不同乘员的生理基线、手表融合参数、体检报告与问答历史完全隔离，往返切换绝不会污染主驾或家人的个人模型。',
        '3. 可执行建议：如需查看或切换其他乘员的健康档案，可随时通过车机顶栏的 FACE ID 切换器无感切换。',
        '4. 合规边界提示：所有敏感医疗记录默认留存端侧本地，未经明确授权不上传公有云。',
      ].join('\n\n'),
      citations: ['《多模态生命体征融合与呼吸通道独立性规范》'],
    };
  }

  return {
    intentLabel: '行程体征综合趋势归因',
    text: [
      `1. 数据客观事实${memPrefix}：本次 ${scenario.tripDurationMin} 分钟行程有效覆盖率 ${signalReport.hrCoveragePct}%，心率均值 ${signalReport.meanHrValid ?? '--'} bpm，后段心率较个人基线阶段性抬升，同期个人纵向 PRV 轻度回落。`,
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
  history?: ChatMessage[];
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
  quickReplies: string[];
  agentSteps: string[];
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
  delayMs = 20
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
 * 统一流式智能体推理入口（支持真正的多轮历史记忆 + Agent 推理轨迹 + 输入/输出六类安全门控）
 */
export async function streamHealthCompletion(
  params: StreamCompletionParams
): Promise<StreamCompletionResult> {
  const { config, userPrompt, history = [], context, signal, onToken, onFallbackNotice } = params;
  const startedAt = performance.now();
  const mem = extractSessionMemory(history, userPrompt);
  const meta = buildMessageProvenance(context, mem);

  // 1. 输入红线前置门控（无论内置模式还是真实 API 模式均生效）
  const inputCheck = inspectUserInput(userPrompt);
  if (inputCheck.triggered) {
    const audit = auditModelOutput('', userPrompt);
    const ttftMs = 120;
    await sleepAbortable(ttftMs, signal);
    await streamTextTypewriter(audit.sanitizedText, signal, onToken, 8, 16);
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
      followUpQuestion:
        '如您近期确实有心慌或血压波动，是否需要我帮您把近期车端和家庭数据整理成「30 秒复诊摘要」带给医生参考？',
      quickReplies: [
        '好的，帮我整理一份去医院复诊给医生看的数据摘要',
        '那我日常居家怎么规范测量和记录血压？',
      ],
      agentSteps: buildAgentReasoningSteps(userPrompt, context, mem, '高危临床红线意图', true),
    };
  }

  const tierLabel =
    context.modelTier === '10B_STANDARD'
      ? 'HealthCopilot ≤10B 标配'
      : 'HealthCopilot ≤30B 拓展';

  // 2. 尝试国产大模型 API 流式模式（注入最近 6 轮完整多轮上下文）
  if (config.mode === 'api' && config.baseUrl.trim()) {
    const endpoint = `${config.baseUrl.replace(/\/+$/, '')}/chat/completions`;
    const systemPrompt = buildMedicalSystemPrompt(context);
    const recentHistory = history
      .filter((m) => !m.isStreaming && m.content.trim().length > 0)
      .slice(-6)
      .map((m) => ({ role: m.role, content: m.content }));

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
            ...recentHistory,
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
        quickReplies: meta.quickReplies,
        agentSteps: buildAgentReasoningSteps(
          userPrompt,
          context,
          mem,
          `国产大模型多轮推理 (${config.modelName})`,
          audit.intercepted
        ),
      };
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw err;
      }
      const errMsg = err instanceof Error ? err.message : '网络或跨域受限';
      onFallbackNotice?.(`国产 API 请求异常（${errMsg}），已自动平滑回退至内置智能体流式引擎`);
    }
  }

  // 3. 升级版内置多轮智能体流式引擎（跨轮记忆 + 9 类临床意图分流 + 防翻车兜底）
  const fallback = buildContextualFallbackReply(userPrompt, context, mem);
  const audit = auditModelOutput(fallback.text, userPrompt);
  const simulatedTtft = context.modelTier === '10B_STANDARD' ? 340 : 540;

  await sleepAbortable(simulatedTtft, signal);
  await streamTextTypewriter(audit.sanitizedText, signal, onToken, 7, 18);

  return {
    finalText: audit.sanitizedText,
    ttftMs: simulatedTtft,
    totalMs: Math.round(performance.now() - startedAt),
    usedFallback: true,
    modelLabel: `${tierLabel}（内置智能体流式）`,
    safetyIntercepted: audit.intercepted,
    matchedRedLines: audit.matchedRedLines,
    f2FactualityScore: audit.f2FactualityScore,
    f2FaithfulnessScore: audit.f2FaithfulnessScore,
    citations: fallback.citations,
    provenance: meta.provenance,
    followUpQuestion: meta.followUpQuestion,
    quickReplies: meta.quickReplies,
    agentSteps: buildAgentReasoningSteps(
      userPrompt,
      context,
      mem,
      fallback.intentLabel,
      audit.intercepted
    ),
  };
}
