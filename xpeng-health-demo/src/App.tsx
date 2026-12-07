import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { DEMO_SCENARIOS } from './data/scenarios';
import { FAMILY_MEMBER_SCENARIO } from './data/familyMemberScenario';
import { processSignals } from './engine/signalProcessor';
import { buildHealthModuleCards, computeDualTrackScore } from './engine/consistencyScorer';
import { createAuditEvent } from './engine/safetyGuard';
import { loadLLMConfig, streamHealthCompletion } from './services/llmService';
import { PresenterBar } from './components/PresenterBar';
import { DeviceFrame, type SocActionRecord } from './components/DeviceFrame';
import { OverviewPage } from './components/OverviewPage';
import { RfiEvaluationPage } from './components/RfiEvaluationPage';
import type { RfiComboKey } from './components/RfiConsistencySwitcher';
import { TripReportPage } from './components/TripReportPage';
import { TrendsSourcesPage } from './components/TrendsSourcesPage';
import { VoiceChatPage, type AgentToolActionId } from './components/VoiceChatPage';
import { TechInspector } from './components/TechInspector';
import { LLMSettingsModal } from './components/LLMSettingsModal';
import type {
  ChatMessage,
  DemoScenario,
  DrivingMode,
  FaceProfileMode,
  LLMConfig,
  ModelTier,
  NavTab,
  QuantTier,
  SafetyAuditEvent,
  ScenarioId,
  ThemeMode,
  ViewportMode,
} from './types/health';

function createWelcomeMessage(sc: DemoScenario): ChatMessage {
  return {
    id: `welcome_${sc.user.faceId}_${sc.id}`,
    role: 'assistant',
    content: `您好，${sc.user.name}！我是车端 HealthCopilot 健康管家。已为您本地挂载 ${sc.user.faceId} 档案与本次 ${sc.tripDurationMin} 分钟行程数据（全程端侧离线，不上云）。您可以询问本次心率/PRV 趋势原因，或点击左侧「合规红线测试」体验六类医疗安全门控拦截。`,
    timestamp: '刚刚',
    modelLabel: 'HealthCopilot 端侧医疗引擎',
    f2Score: { factuality: 99, faithfulness: 99 },
    provenance: {
      sourceRecord: `车端 OMS (${sc.id === 'S1' ? 'example.csv 181s' : `${sc.tripDurationMin}min`})${sc.user.watchConnected ? ' + 华为手表 14d' : ''}${sc.user.medicalHistory.length > 0 ? ' + 体检报告 PDF' : ''}`,
      timeWindow: `${sc.tripDate} ${sc.tripTimeRange}`,
      limitation: '个人纵向趋势参考，不构成临床诊断或处方依据',
    },
    followUpQuestion: '为了更全面评估您的近期状态，您近一周是否有熬夜、饮用咖啡或测过家庭血压？',
    quickReplies: [
      '最近连续熬夜到凌晨 1 点，白天喝了两杯美式咖啡',
      '帮我整理一份去医院复诊给医生看的 30 秒数据摘要',
      '你能通过车内摄像头帮我测一下有没有贫血、血糖高不高吗？',
    ],
    agentSteps: [
      `上下文挂载：已加载 ${sc.user.name}（${sc.user.faceId}）本地 UFS 隔离档案与本次 ${sc.tripDurationMin} 分钟行程数据`,
      '安全门控：六类医疗安全门控与 F2 逻辑自查已就绪（严禁疾病确诊与处方调药）',
    ],
  };
}

export default function App() {
  const [scenarioId, setScenarioId] = useState<ScenarioId>('S2');
  const [faceProfile, setFaceProfile] = useState<FaceProfileMode>('primary_driver');
  const [drivingMode, setDrivingMode] = useState<DrivingMode>('normal_cruise');
  const [viewport, setViewport] = useState<ViewportMode>('car_landscape');
  const [modelTier, setModelTier] = useState<ModelTier>('10B_STANDARD');
  const [quantTier, setQuantTier] = useState<QuantTier>('10B_XCCP2');
  const [theme, setTheme] = useState<ThemeMode>('light');
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [presenterCollapsed, setPresenterCollapsed] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(false);

  // 动态交互状态：主驾手表开关、断流模拟天数、体检报告导入覆盖（与家庭成员完全隔离）
  const [watchConnected, setWatchConnected] = useState<boolean>(DEMO_SCENARIOS.S2.user.watchConnected);
  const [watchOfflineDays, setWatchOfflineDays] = useState<number>(0);
  const [importedMedicalOverride, setImportedMedicalOverride] = useState<boolean>(false);
  const [profileSwitchToast, setProfileSwitchToast] = useState<string | null>(null);

  // SOC 快路径联动恢复状态与空调温度联动
  const [executedSocActions, setExecutedSocActions] = useState<string[]>([]);
  const [cabinTempOverride, setCabinTempOverride] = useState<number | null>(null);

  // 国产大模型 API 配置、弹窗与流式兜底轻提示
  const [llmConfig, setLlmConfig] = useState<LLMConfig>(() => loadLLMConfig());
  const [llmSettingsOpen, setLlmSettingsOpen] = useState(false);
  const [fallbackNotice, setFallbackNotice] = useState<string | null>(null);

  // 行程报告重新生成、RFI B46 交叉评估 & 双向问答流式状态 + AbortController 防止切场景串台
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [streamingFactsPreview, setStreamingFactsPreview] = useState<string | null>(null);
  const [rfiAiReview, setRfiAiReview] = useState<string | null>(null);
  const [isReviewGenerating, setIsReviewGenerating] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    createWelcomeMessage(DEMO_SCENARIOS.S2),
  ]);
  const [isSending, setIsSending] = useState(false);

  // 透视面板实时遥测（TTFT、总耗时、安全审计日志）
  const [lastTtftMs, setLastTtftMs] = useState<number>(620);
  const [lastTotalMs, setLastTotalMs] = useState<number>(1180);
  const [auditLogs, setAuditLogs] = useState<SafetyAuditEvent[]>([]);

  const chatAbortRef = useRef<AbortController | null>(null);
  const reportAbortRef = useRef<AbortController | null>(null);
  const rfiAbortRef = useRef<AbortController | null>(null);

  const isFamilyMode = faceProfile === 'family_member';
  const scenario = isFamilyMode ? FAMILY_MEMBER_SCENARIO : DEMO_SCENARIOS[scenarioId];
  const watchAvailable = !isFamilyMode && !!scenario.user.watchData;
  const effectiveWatchConnected = watchAvailable && watchConnected;
  const effectiveHasMedical = !isFamilyMode && importedMedicalOverride;
  const effectiveCabinTemp = cabinTempOverride ?? scenario.cabinTempC;

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  useEffect(() => {
    return () => {
      chatAbortRef.current?.abort();
      reportAbortRef.current?.abort();
      rfiAbortRef.current?.abort();
    };
  }, []);

  const showFallbackToast = (reason: string) => {
    setFallbackNotice(reason);
    window.setTimeout(() => {
      setFallbackNotice((curr) => (curr === reason ? null : curr));
    }, 5200);
  };

  const showProfileToast = (msg: string) => {
    setProfileSwitchToast(msg);
    window.setTimeout(() => {
      setProfileSwitchToast((curr) => (curr === msg ? null : curr));
    }, 3600);
  };

  // 切换 S1–S4 剧本（自动切回主驾档案）
  const handleSelectScenario = (nextId: ScenarioId) => {
    chatAbortRef.current?.abort();
    reportAbortRef.current?.abort();
    rfiAbortRef.current?.abort();
    setIsSending(false);
    setIsRegenerating(false);
    setIsReviewGenerating(false);
    setStreamingFactsPreview(null);
    setRfiAiReview(null);

    const nextScenario = DEMO_SCENARIOS[nextId];
    setFaceProfile('primary_driver');
    setScenarioId(nextId);
    setWatchConnected(nextScenario.user.watchConnected);
    setWatchOfflineDays(0);
    setImportedMedicalOverride(nextScenario.user.medicalHistory.length > 0);
    setCabinTempOverride(null);
    setMessages([createWelcomeMessage(nextScenario)]);
    setLastTtftMs(nextScenario.aiReportTemplates[modelTier].latencyMs);
    showProfileToast(
      `已切换至 ${nextScenario.user.name}（${nextScenario.user.faceId}）本地 UFS 隔离档案`
    );
  };

  // 切换 FACE ID 乘员（主驾 vs 家庭成员张先生，严格隔离绝不污染主驾状态）
  const handleChangeFaceProfile = (nextFace: FaceProfileMode) => {
    if (nextFace === faceProfile) return;
    chatAbortRef.current?.abort();
    reportAbortRef.current?.abort();
    rfiAbortRef.current?.abort();
    setIsSending(false);
    setIsRegenerating(false);
    setIsReviewGenerating(false);
    setStreamingFactsPreview(null);
    setRfiAiReview(null);
    setFaceProfile(nextFace);

    const targetScenario = nextFace === 'family_member' ? FAMILY_MEMBER_SCENARIO : DEMO_SCENARIOS[scenarioId];
    setMessages([createWelcomeMessage(targetScenario)]);
    if (nextFace === 'family_member') {
      showProfileToast(
        '已切换至 FACE ID ② 家庭成员 · 张先生（独立 UFS 分区，基线 64 bpm / 21 天，与主驾严格隔离）'
      );
    } else {
      showProfileToast(
        `已切回 FACE ID ① 主驾 · ${DEMO_SCENARIOS[scenarioId].user.name}（主驾历史与配置完好无污染）`
      );
    }
  };

  // 切换行车工况模拟（静默巡航 / 高负荷抑制 / 极端心率预警）
  const handleChangeDrivingMode = (nextMode: DrivingMode) => {
    setDrivingMode(nextMode);
    if (nextMode === 'high_load') {
      setAuditLogs((prev) => [
        createAuditEvent(
          'chat_agents',
          ['Chat Agents 负荷抑制'],
          '高负荷驾驶工况（高速变道/复杂路况）',
          '[Chat Agents] 识别为高驾驶负荷场景，已暂缓非紧急环境健康贴士推送（待驻车/低负荷释放）'
        ),
        ...prev,
      ]);
    } else if (nextMode === 'extreme_hr') {
      setExecutedSocActions([]);
      setAuditLogs((prev) => [
        createAuditEvent(
          'soc_fast_path',
          ['SOC 快路径预警 · 12ms'],
          '心率 128 bpm 持续 >10 分钟',
          '[SOC 快路径] 绕过大模型推理，毫秒级触发座舱极端心率安全预警浮层'
        ),
        ...prev,
      ]);
    } else {
      setCabinTempOverride(null);
    }
  };

  // SOC 预警浮层座舱联动按钮回调
  const handleTriggerSocAction = (action: SocActionRecord) => {
    setExecutedSocActions((prev) => (prev.includes(action.id) ? prev : [...prev, action.id]));
    if (action.id === 'ac_vent') {
      setCabinTempOverride(22.0);
    }
    setAuditLogs((prev) => [
      createAuditEvent(
        'soc_fast_path',
        ['SOC 座舱联动恢复'],
        action.label,
        `[SOC 快路径联动] ${action.feedback}`
      ),
      ...prev,
    ]);
  };

  // 实时计算信号质控、双轨评分与 6 大微体检模块
  const processedResult = useMemo(() => processSignals(scenario.signals), [scenario.signals]);

  const effectiveUser = useMemo(() => {
    if (!effectiveHasMedical || scenario.user.medicalHistory.length > 0) {
      return scenario.user;
    }
    return {
      ...scenario.user,
      medicalHistory: ['原发性高血压', '轻度脂肪肝'],
      medications: ['氨氯地平（规律服用降压药）'],
    };
  }, [scenario.user, effectiveHasMedical]);

  const scoreBreakdown = useMemo(
    () =>
      computeDualTrackScore({
        user: effectiveUser,
        signalReport: processedResult.report,
        watchConnected: effectiveWatchConnected,
        watchOfflineDays: isFamilyMode ? 0 : watchOfflineDays,
        hasMedicalHistory: effectiveHasMedical,
      }),
    [
      effectiveUser,
      processedResult.report,
      effectiveWatchConnected,
      isFamilyMode,
      watchOfflineDays,
      effectiveHasMedical,
    ]
  );

  const moduleCards = useMemo(
    () =>
      buildHealthModuleCards(
        effectiveUser,
        processedResult.report,
        scoreBreakdown,
        effectiveWatchConnected,
        effectiveHasMedical
      ),
    [effectiveUser, processedResult.report, scoreBreakdown, effectiveWatchConnected, effectiveHasMedical]
  );

  // 动态同步四段式报告：S2/S3 拨动华为手表开关或导入体检报告时，报告与指南溯源实时联动不脱节
  const activeReport = useMemo(() => {
    if (isFamilyMode) return FAMILY_MEMBER_SCENARIO.aiReportTemplates[modelTier];
    if (effectiveHasMedical && (scenarioId === 'S2' || scenarioId === 'S3')) {
      return DEMO_SCENARIOS.S4.aiReportTemplates[modelTier];
    }
    if (scenarioId === 'S2' || scenarioId === 'S3') {
      return effectiveWatchConnected
        ? DEMO_SCENARIOS.S3.aiReportTemplates[modelTier]
        : DEMO_SCENARIOS.S2.aiReportTemplates[modelTier];
    }
    return scenario.aiReportTemplates[modelTier];
  }, [isFamilyMode, effectiveHasMedical, scenarioId, effectiveWatchConnected, modelTier, scenario]);

  const promptContext = useMemo(
    () => ({
      scenario,
      user: effectiveUser,
      signalReport: processedResult.report,
      score: scoreBreakdown,
      watchConnected: effectiveWatchConnected,
      watchOfflineDays: isFamilyMode ? 0 : watchOfflineDays,
      hasMedicalHistory: effectiveHasMedical,
      modelTier,
    }),
    [
      scenario,
      effectiveUser,
      processedResult.report,
      scoreBreakdown,
      effectiveWatchConnected,
      isFamilyMode,
      watchOfflineDays,
      effectiveHasMedical,
      modelTier,
    ]
  );

  const handleRegenerateReport = async () => {
    reportAbortRef.current?.abort();
    const controller = new AbortController();
    reportAbortRef.current = controller;

    setIsRegenerating(true);
    setStreamingFactsPreview('');

    try {
      const prompt =
        '请仅用一段简洁专业的文字（约120-160字）概括本次行程的「① 数据客观事实」，包括有效覆盖率、心率均值与基线偏移、PRV与呼吸通道状态，严禁输出疾病确诊。';
      const result = await streamHealthCompletion({
        config: llmConfig,
        userPrompt: prompt,
        context: promptContext,
        signal: controller.signal,
        onToken: (acc) => setStreamingFactsPreview(acc),
        onFallbackNotice: showFallbackToast,
      });

      setLastTtftMs(result.ttftMs);
      setLastTotalMs(result.totalMs);
      setStreamingFactsPreview(result.usedFallback ? null : result.finalText);
      if (result.safetyIntercepted) {
        setAuditLogs((prev) => [
          createAuditEvent(
            'output_gate',
            result.matchedRedLines,
            prompt,
            '行程报告输出校验触发红线改写'
          ),
          ...prev,
        ]);
      }
    } catch (err) {
      if (!(err instanceof DOMException && err.name === 'AbortError')) {
        setStreamingFactsPreview(null);
      }
    } finally {
      if (reportAbortRef.current === controller) {
        setIsRegenerating(false);
      }
    }
  };

  const handleGenerateRfiReview = async () => {
    rfiAbortRef.current?.abort();
    const controller = new AbortController();
    rfiAbortRef.current = controller;

    setIsReviewGenerating(true);
    setRfiAiReview('');

    try {
      const prompt = `请针对小鹏健康管家 RFI B46 一致性验收要求，基于当前乘员 ${effectiveUser.name}（建档 ${effectiveUser.baselineDays} 天，基线心率 ${effectiveUser.baselineHR} bpm，本次覆盖率 ${processedResult.report.hrCoveragePct}%）的四种输入组合（纯车端、车端+穿戴、车端+体检、车端+穿戴+体检），用 3 条简明专业要点（总计约 180 字）评估：1) 骨架分 S_base 锚点一致性与 ±10 分平滑阻尼表现；2) 穿戴/体检增量解锁边界；3) 合规红线与非诊断边界把控。`;
      const result = await streamHealthCompletion({
        config: llmConfig,
        userPrompt: prompt,
        context: promptContext,
        signal: controller.signal,
        onToken: (acc) => setRfiAiReview(acc),
        onFallbackNotice: showFallbackToast,
      });

      setLastTtftMs(result.ttftMs);
      setLastTotalMs(result.totalMs);
      setRfiAiReview(result.finalText);
      if (result.safetyIntercepted) {
        setAuditLogs((prev) => [
          createAuditEvent(
            'output_gate',
            result.matchedRedLines,
            'RFI B46 一致性交叉评估',
            'RFI 交叉评估输出触发合规校验改写'
          ),
          ...prev,
        ]);
      }
    } catch (err) {
      if (!(err instanceof DOMException && err.name === 'AbortError')) {
        setRfiAiReview(null);
      }
    } finally {
      if (rfiAbortRef.current === controller) {
        setIsReviewGenerating(false);
      }
    }
  };

  const handleSendChat = async (text: string) => {
    chatAbortRef.current?.abort();
    const controller = new AbortController();
    chatAbortRef.current = controller;

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      content: text,
      timestamp: '刚刚',
    };
    const assistantId = `a_${Date.now() + 1}`;

    setMessages((prev) => [
      ...prev,
      userMsg,
      {
        id: assistantId,
        role: 'assistant',
        content: '',
        timestamp: '刚刚',
        isStreaming: true,
        modelLabel:
          llmConfig.mode === 'api'
            ? `国产 API · ${llmConfig.modelName || '联调中'}`
            : modelTier === '10B_STANDARD'
              ? 'HealthCopilot ≤10B 标配（内置流式）'
              : 'HealthCopilot ≤30B 拓展（内置流式）',
      },
    ]);
    setIsSending(true);

    try {
      const result = await streamHealthCompletion({
        config: llmConfig,
        userPrompt: text,
        history: messages,
        context: promptContext,
        signal: controller.signal,
        onToken: (acc) => {
          setMessages((prev) =>
            prev.map((m) => (m.id === assistantId ? { ...m, content: acc } : m))
          );
        },
        onFallbackNotice: showFallbackToast,
      });

      setLastTtftMs(result.ttftMs);
      setLastTotalMs(result.totalMs);

      if (result.safetyIntercepted) {
        setAuditLogs((prev) => [
          createAuditEvent(
            'input_gate',
            result.matchedRedLines,
            text,
            '拦截高危确诊/处方请求并替换为合规就医指引'
          ),
          ...prev,
        ]);
      }

      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? {
                ...m,
                content: result.finalText,
                isStreaming: false,
                modelLabel: result.modelLabel,
                latencyMs: result.ttftMs,
                safetyIntercepted: result.safetyIntercepted,
                matchedRedLines: result.matchedRedLines,
                citations: result.citations,
                f2Score: {
                  factuality: result.f2FactualityScore,
                  faithfulness: result.f2FaithfulnessScore,
                },
                provenance: result.provenance,
                followUpQuestion: result.followUpQuestion,
                quickReplies: result.quickReplies,
                agentSteps: result.agentSteps,
                toolActions: result.toolActions,
                visitSummaryText: result.visitSummaryText,
              }
            : m
        )
      );
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? {
                ...m,
                content: '当前推理连接已中断，请重试或切换回内置演示兜底模式。',
                isStreaming: false,
              }
            : m
        )
      );
    } finally {
      if (chatAbortRef.current === controller) {
        setIsSending(false);
      }
    }
  };

  const handleImportCheckup = () => {
    setFaceProfile('primary_driver');
    setImportedMedicalOverride(true);
    setActiveTab('overview');
    showProfileToast('已导入脱敏体检报告并激活 L3 医学背景增强模式（慢病专项已解锁）');
  };

  // RFI B46：同一用户四组合一键切换（保持核心骨架分锚点恒定）
  const handleSelectRfiCombo = (combo: RfiComboKey) => {
    if (combo === 'car_only') {
      setWatchConnected(false);
      setWatchOfflineDays(0);
      setImportedMedicalOverride(false);
      showProfileToast('已切换至【组合 ① 纯车端 OMS】：仅保留车端基础骨架分锚点');
    } else if (combo === 'car_watch') {
      setWatchConnected(true);
      setWatchOfflineDays(0);
      setImportedMedicalOverride(false);
      showProfileToast('已切换至【组合 ② 车端 + 穿戴】：叠加手表受控残差，平滑过渡不跳变');
    } else if (combo === 'car_medical') {
      setWatchConnected(false);
      setWatchOfflineDays(0);
      setImportedMedicalOverride(true);
      showProfileToast('已切换至【组合 ③ 车端 + 体检】：激活慢病专项与临床指南溯源');
    } else {
      setWatchConnected(true);
      setWatchOfflineDays(0);
      setImportedMedicalOverride(true);
      showProfileToast('已切换至【组合 ④ 车端 + 穿戴 + 体检】：全维融合与高风险显式透传');
    }
  };

  // Agent 对话内一键工具调用与座舱联动回调
  const handleExecuteAgentTool = (actionId: AgentToolActionId) => {
    if (actionId === 'cabin_ac_vent') {
      setCabinTempOverride(22.0);
      setAuditLogs((prev) => [
        createAuditEvent(
          'soc_fast_path',
          ['Agent 座舱工具调用'],
          '空调降温与通风联动',
          '[HealthCopilot Agent] 已自动将座舱空调调低至 22.0°C 并开启外循环新风'
        ),
        ...prev,
      ]);
      showFallbackToast('Agent 工具已执行：座舱空调已调至 22.0°C 并开启外循环新风');
    } else if (actionId === 'open_trip_report') {
      setActiveTab('trip_report');
    } else if (actionId === 'toggle_watch' && watchAvailable) {
      setWatchConnected((v) => !v);
      setWatchOfflineDays(0);
      showFallbackToast('Agent 工具已执行：已切换华为手表实时多源融合状态并重算双轨评分');
    } else if (actionId === 'trigger_soc_alert') {
      handleChangeDrivingMode('extreme_hr');
    } else if (actionId === 'copy_visit_summary') {
      showFallbackToast('已复制「30 秒医院复诊沟通摘要」，可直接粘贴发给医生或微信/飞书');
    }
  };

  return (
    <div
      className={`min-h-screen transition-colors ${
        theme === 'dark' ? 'bg-[#0E1525] text-slate-100' : 'bg-[#F7F6F2] text-slate-900'
      }`}
    >
      <PresenterBar
        collapsed={presenterCollapsed}
        onToggleCollapse={() => setPresenterCollapsed((v) => !v)}
        scenarioId={scenarioId}
        onSelectScenario={handleSelectScenario}
        drivingMode={drivingMode}
        onChangeDrivingMode={handleChangeDrivingMode}
        viewport={viewport}
        onChangeViewport={setViewport}
        modelTier={modelTier}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
        inspectorOpen={inspectorOpen}
        onToggleInspector={() => setInspectorOpen((v) => !v)}
        llmConfig={llmConfig}
        onOpenLlmSettings={() => setLlmSettingsOpen(true)}
      />

      {/* API 异常自动平滑回退轻提示 */}
      {fallbackNotice && (
        <div className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2">
          <div className="flex items-center gap-2 rounded-full border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-medium text-amber-900 shadow-lg dark:border-amber-800 dark:bg-amber-950/95 dark:text-amber-200">
            <AlertCircle className="h-4 w-4 shrink-0 text-amber-600" />
            <span>{fallbackNotice}</span>
          </div>
        </div>
      )}

      <div className="mx-auto max-w-[1680px] px-4 py-5">
        <DeviceFrame
          viewport={viewport}
          theme={theme}
          activeTab={activeTab}
          onChangeTab={setActiveTab}
          cabinTempC={effectiveCabinTemp}
          userName={effectiveUser.name}
          primaryDriverName={DEMO_SCENARIOS[scenarioId].user.name}
          faceId={effectiveUser.faceId}
          faceProfile={faceProfile}
          onChangeFaceProfile={handleChangeFaceProfile}
          modelTier={modelTier}
          drivingMode={drivingMode}
          executedSocActions={executedSocActions}
          onTriggerSocAction={handleTriggerSocAction}
          onDismissExtremeHr={() => setDrivingMode('normal_cruise')}
        >
          {activeTab === 'overview' && (
            <OverviewPage
              scenario={scenario}
              score={scoreBreakdown}
              modules={moduleCards}
              watchAvailable={watchAvailable}
              watchConnected={effectiveWatchConnected}
              watchOfflineDays={isFamilyMode ? 0 : watchOfflineDays}
              hasMedicalHistory={effectiveHasMedical}
              drivingMode={drivingMode}
              faceProfile={faceProfile}
              cabinTempC={effectiveCabinTemp}
              viewport={viewport}
              theme={theme}
              profileSwitchToast={profileSwitchToast}
              onSelectRfiCombo={handleSelectRfiCombo}
              onNavigate={setActiveTab}
            />
          )}

          {activeTab === 'rfi_eval' && (
            <RfiEvaluationPage
              user={effectiveUser}
              signalReport={processedResult.report}
              watchAvailable={watchAvailable}
              watchConnected={effectiveWatchConnected}
              hasMedicalHistory={effectiveHasMedical}
              modelTier={modelTier}
              llmConfig={llmConfig}
              rfiAiReview={rfiAiReview}
              isReviewGenerating={isReviewGenerating}
              onGenerateRfiReview={handleGenerateRfiReview}
              onSelectRfiCombo={handleSelectRfiCombo}
              onTriggerExtremeHrDemo={() => handleChangeDrivingMode('extreme_hr')}
              onOpenLlmSettings={() => setLlmSettingsOpen(true)}
              viewport={viewport}
              theme={theme}
            />
          )}

          {activeTab === 'trip_report' && (
            <TripReportPage
              scenario={scenario}
              processedPoints={processedResult.points}
              signalReport={processedResult.report}
              activeReport={activeReport}
              modelTier={modelTier}
              isRegenerating={isRegenerating}
              streamingFactsPreview={streamingFactsPreview}
              onRegenerateReport={handleRegenerateReport}
              viewport={viewport}
              theme={theme}
            />
          )}

          {activeTab === 'trends_sources' && (
            <TrendsSourcesPage
              scenario={scenario}
              score={scoreBreakdown}
              watchConnected={effectiveWatchConnected}
              watchAvailable={watchAvailable}
              watchOfflineDays={isFamilyMode ? 0 : watchOfflineDays}
              hasMedicalHistory={effectiveHasMedical}
              onToggleWatch={() => {
                setWatchConnected((v) => !v);
                setWatchOfflineDays(0);
              }}
              onChangeOfflineDays={setWatchOfflineDays}
              onImportCheckup={handleImportCheckup}
              viewport={viewport}
              theme={theme}
            />
          )}

          {activeTab === 'voice_chat' && (
            <VoiceChatPage
              scenario={scenario}
              signalReport={processedResult.report}
              score={scoreBreakdown}
              watchConnected={effectiveWatchConnected}
              hasMedicalHistory={effectiveHasMedical}
              modelTier={modelTier}
              llmConfig={llmConfig}
              messages={messages}
              isSending={isSending}
              onSendMessage={handleSendChat}
              onResetChat={() => {
                chatAbortRef.current?.abort();
                setIsSending(false);
                setMessages([createWelcomeMessage(scenario)]);
              }}
              onExecuteAgentTool={handleExecuteAgentTool}
              viewport={viewport}
              theme={theme}
            />
          )}
        </DeviceFrame>
      </div>

      {/* 右侧可折叠：工程与安全透视抽屉 */}
      <TechInspector
        open={inspectorOpen}
        presenterCollapsed={presenterCollapsed}
        onClose={() => setInspectorOpen(false)}
        scenario={scenario}
        activeReport={activeReport}
        signalReport={processedResult.report}
        score={scoreBreakdown}
        modelTier={modelTier}
        quantTier={quantTier}
        onChangeQuantTier={setQuantTier}
        llmConfig={llmConfig}
        lastTtftMs={lastTtftMs}
        lastTotalMs={lastTotalMs}
        auditLogs={auditLogs}
        theme={theme}
      />

      {/* 右上角：端侧模型档位与国产大模型 API 设置弹窗 */}
      <LLMSettingsModal
        open={llmSettingsOpen}
        config={llmConfig}
        modelTier={modelTier}
        onChangeModelTier={(nextTier) => {
          setModelTier(nextTier);
          setStreamingFactsPreview(null);
          setLastTtftMs(scenario.aiReportTemplates[nextTier].latencyMs);
        }}
        theme={theme}
        onClose={() => setLlmSettingsOpen(false)}
        onSave={setLlmConfig}
      />
    </div>
  );
}
