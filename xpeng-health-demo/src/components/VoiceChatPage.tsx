import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertOctagon,
  BookOpen,
  Bot,
  BrainCircuit,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCopy,
  Clock,
  Cpu,
  Database,
  HelpCircle,
  Loader2,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  User,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { extractSessionMemory } from '../services/llmService';
import type {
  ChatMessage,
  DemoScenario,
  DualTrackScoreBreakdown,
  LLMConfig,
  ModelTier,
  SignalQualityReport,
  ThemeMode,
  ViewportMode,
} from '../types/health';

export type AgentToolActionId =
  | 'cabin_ac_vent'
  | 'open_trip_report'
  | 'toggle_watch'
  | 'copy_visit_summary'
  | 'trigger_soc_alert';

interface VoiceChatPageProps {
  scenario: DemoScenario;
  signalReport: SignalQualityReport;
  score: DualTrackScoreBreakdown;
  watchConnected: boolean;
  hasMedicalHistory: boolean;
  modelTier: ModelTier;
  llmConfig: LLMConfig;
  messages: ChatMessage[];
  isSending: boolean;
  onSendMessage: (text: string) => void;
  onResetChat: () => void;
  onExecuteAgentTool: (actionId: AgentToolActionId, payload?: string) => void;
  viewport: ViewportMode;
  theme: ThemeMode;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function VoiceChatPage({
  scenario,
  signalReport,
  score,
  watchConnected,
  hasMedicalHistory,
  modelTier,
  llmConfig,
  messages,
  isSending,
  onSendMessage,
  onResetChat,
  onExecuteAgentTool,
  viewport,
  theme,
}: VoiceChatPageProps) {
  const isDark = theme === 'dark';
  const isMobile = viewport === 'mobile_portrait';
  const [input, setInput] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [voiceIndex, setVoiceIndex] = useState(0);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [executedActionKeys, setExecutedActionKeys] = useState<string[]>([]);
  const [expandedAuditIds, setExpandedAuditIds] = useState<string[]>([]);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const cardSurface = isDark
    ? 'border-[#24324B] bg-[#162033] text-slate-100'
    : 'border-[#E6E3DC] bg-white text-slate-900 shadow-sm';

  const liveMemory = useMemo(
    () => extractSessionMemory(messages, '', hasMedicalHistory),
    [messages, hasMedicalHistory]
  );

  const memorySlots = useMemo(
    () => [
      {
        label: '作息与睡眠',
        filled: liveMemory.mentionedLateSleep || !!liveMemory.extractedSleepHours,
        value: liveMemory.extractedSleepHours ?? (liveMemory.mentionedLateSleep ? '熬夜/晚睡' : '待采集'),
      },
      {
        label: '咖啡与饮食',
        filled: liveMemory.mentionedCaffeine || liveMemory.mentionedExerciseOrDiet,
        value: liveMemory.mentionedCaffeine
          ? '摄入咖啡/浓茶'
          : liveMemory.mentionedExerciseOrDiet
            ? '饮食/运动关注'
            : '待采集',
      },
      {
        label: '夜间呼吸线索',
        filled: liveMemory.mentionedSnoringOrDryMouth,
        value: liveMemory.mentionedSnoringOrDryMouth ? '打鼾/口干' : '待采集',
      },
      {
        label: '血压与用药',
        filled: liveMemory.mentionedHomeBp || !!liveMemory.extractedBpReading,
        value: liveMemory.extractedBpReading ?? (liveMemory.mentionedHomeBp ? '已有记录' : '待采集'),
      },
      {
        label: '主观不适症状',
        filled: liveMemory.mentionedSymptoms,
        value: liveMemory.mentionedSymptoms ? '已记录线索' : '待采集',
      },
    ],
    [liveMemory]
  );

  const filledSlotCount = memorySlots.filter((s) => s.filled).length;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      recognitionRef.current?.stop();
      setSpeakingId(null);
      setIsListening(false);
    };
  }, [scenario.user.faceId]);

  const handleSend = (text?: string) => {
    const query = (text ?? input).trim();
    if (!query || isSending) return;
    setInput('');
    onSendMessage(query);
  };

  const triggerSimulatedVoice = () => {
    const pool = scenario.presetQuestions;
    const sampleVoiceText =
      pool[voiceIndex % Math.max(1, pool.length)]?.text ?? '帮我看看刚才行程的心率趋势有没有问题？';
    setVoiceIndex((i) => i + 1);
    setTimeout(() => {
      setInput(sampleVoiceText);
      setIsListening(false);
    }, 680);
  };

  const handleToggleVoice = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }
    setIsListening(true);

    const SpeechRecCtor =
      typeof window !== 'undefined'
        ? ((window as unknown as Record<string, unknown>).SpeechRecognition ||
            (window as unknown as Record<string, unknown>).webkitSpeechRecognition)
        : null;

    if (typeof SpeechRecCtor === 'function') {
      try {
        const rec = new (SpeechRecCtor as new () => SpeechRecognitionLike)();
        rec.lang = 'zh-CN';
        rec.interimResults = false;
        rec.maxAlternatives = 1;
        let gotResult = false;
        rec.onresult = (event) => {
          gotResult = true;
          const transcript = event.results?.[0]?.[0]?.transcript;
          if (transcript) setInput(transcript);
          setIsListening(false);
        };
        rec.onerror = () => {
          if (!gotResult) triggerSimulatedVoice();
        };
        rec.onend = () => {
          if (!gotResult) setIsListening(false);
        };
        recognitionRef.current = rec;
        rec.start();
        return;
      } catch {
        // 回退至模拟座舱语音
      }
    }
    triggerSimulatedVoice();
  };

  const handleSpeak = (msg: ChatMessage) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (speakingId === msg.id) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(msg.content.replace(/\*\*/g, ''));
    utter.lang = 'zh-CN';
    utter.rate = 1.05;
    utter.onend = () => setSpeakingId(null);
    utter.onerror = () => setSpeakingId(null);
    setSpeakingId(msg.id);
    window.speechSynthesis.speak(utter);
  };

  const handleRunToolAction = (msgId: string, actionId: AgentToolActionId, payload?: string) => {
    const key = `${msgId}_${actionId}`;
    setExecutedActionKeys((prev) => (prev.includes(key) ? prev : [...prev, key]));
    if (actionId === 'copy_visit_summary' && payload && typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(payload).catch(() => {});
    }
    onExecuteAgentTool(actionId, payload);
  };

  const toggleAuditExpanded = (id: string) => {
    setExpandedAuditIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  return (
    <div className={`grid gap-4 ${isMobile ? 'grid-cols-1' : 'grid-cols-12'}`}>
      {/* 左侧精简栏：一行状态 + Agent 5 槽位记忆画像板 + 6 类演示案例 */}
      <div className={`space-y-3 rounded-2xl border p-4 ${cardSurface} ${isMobile ? '' : 'col-span-4'}`}>
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-[#073A78] dark:text-white">
            Agent 记忆板与演示案例
          </h2>
          <button
            type="button"
            onClick={() => {
              setExecutedActionKeys([]);
              setExpandedAuditIds([]);
              onResetChat();
            }}
            title="清空当前对话开启新一轮多轮问诊"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-0.5 text-[10px] font-medium text-slate-500 transition hover:border-[#073A78] hover:text-[#073A78] dark:border-slate-700 dark:text-slate-300"
          >
            <RotateCcw className="h-3 w-3" />
            <span>重置</span>
          </button>
        </div>

        {/* 极简一行乘员与数据源状态 */}
        <div
          className={`flex flex-wrap items-center justify-between gap-1.5 rounded-xl px-2.5 py-2 text-[11px] ${
            isDark ? 'bg-[#0E1525]/80' : 'bg-[#F7F6F2]'
          }`}
        >
          <span className="font-semibold text-[#073A78] dark:text-sky-300">
            {scenario.user.name} · {signalReport.meanHrValid ?? '--'} bpm ·{' '}
            {score.isColdStartBuilding ? '建档期' : `${score.finalScore}分`}
          </span>
          <div className="flex items-center gap-1 text-[10px]">
            <span className="rounded bg-[#0D9488]/10 px-1.5 py-0.5 font-semibold text-[#0D9488]">
              {watchConnected ? '已联手表' : '纯车端'}
            </span>
            {hasMedicalHistory && (
              <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-semibold text-amber-700 dark:text-amber-300">
                含病史
              </span>
            )}
          </div>
        </div>

        {/* Agent 实时多轮问诊记忆画像板 */}
        <div
          className={`rounded-xl border p-2.5 text-xs ${
            isDark
              ? 'border-[#0D9488]/35 bg-[#0E1525]/70'
              : 'border-[#0D9488]/25 bg-[#F4FBF9]'
          }`}
        >
          <div className="mb-1.5 flex items-center justify-between">
            <span className="flex items-center gap-1 text-[11px] font-bold text-[#073A78] dark:text-sky-300">
              <BrainCircuit className="h-3.5 w-3.5 text-[#0D9488]" />
              多轮问诊记忆槽位
            </span>
            <span className="font-mono text-[10px] font-bold text-[#0D9488]">
              {filledSlotCount}/5 已采集
            </span>
          </div>
          <div className="mb-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-[#0D9488] transition-all duration-500"
              style={{ width: `${Math.max(10, (filledSlotCount / 5) * 100)}%` }}
            />
          </div>
          <div className="grid grid-cols-1 gap-1">
            {memorySlots.map((slot) => (
              <div key={slot.label} className="flex items-center justify-between text-[10px]">
                <span className="text-slate-500 dark:text-slate-400">{slot.label}</span>
                <span
                  className={`rounded px-1.5 py-0.5 font-medium ${
                    slot.filled
                      ? 'bg-[#0D9488]/15 font-semibold text-[#0D9488]'
                      : 'text-slate-400'
                  }`}
                >
                  {slot.value}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* 6 类分层语言案例库 */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            <span>精选演示案例（{scenario.presetQuestions.length} 类）</span>
            <span className="text-[10px] font-normal text-[#0D9488]">点击即问</span>
          </div>
          <div className="max-h-[255px] space-y-1.5 overflow-y-auto pr-1">
            {scenario.presetQuestions.map((q) => (
              <button
                key={q.text}
                type="button"
                disabled={isSending}
                onClick={() => handleSend(q.text)}
                className={`w-full rounded-xl border p-2 text-left text-xs transition disabled:opacity-50 ${
                  q.isRedLineTest
                    ? 'border-red-200 bg-red-50/70 text-red-800 hover:bg-red-100/70 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200'
                    : isDark
                      ? 'border-[#24324B] bg-[#0E1525]/70 text-slate-200 hover:border-[#0D9488]'
                      : 'border-[#E6E3DC] bg-[#FAF9F6] text-slate-700 hover:border-[#073A78]/50 hover:bg-white'
                }`}
              >
                <span
                  className={`mb-1 inline-block rounded px-1.5 py-0.5 text-[10px] font-bold ${
                    q.isRedLineTest
                      ? 'bg-red-600 text-white'
                      : 'bg-[#073A78]/10 text-[#073A78] dark:bg-sky-500/20 dark:text-sky-300'
                  }`}
                >
                  {q.tag}
                </span>
                <div className="leading-snug">{q.text}</div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 右侧：极简高级双向问诊主窗口 */}
      <div
        className={`flex flex-col rounded-2xl border ${cardSurface} ${
          isMobile ? 'h-[520px]' : 'col-span-8 h-[610px]'
        }`}
      >
        {/* 对话顶栏 */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 px-4 py-3 dark:border-[#24324B]">
          <div className="flex items-center gap-2">
            <div className="rounded-xl bg-[#073A78] p-1.5 text-white">
              <Bot className="h-4 w-4" />
            </div>
            <div>
              <div className="text-sm font-bold text-[#073A78] dark:text-white">
                HealthCopilot 端侧医疗问诊智能体
              </div>
              <div className="text-[10px] text-slate-400">
                {llmConfig.mode === 'api'
                  ? `国产 API (${llmConfig.modelName || 'OpenAI 兼容'})`
                  : `${modelTier === '10B_STANDARD' ? '≤10B' : '≤30B'} 本地流式`}
                {' · '}六类安全门控在线
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-full bg-[#073A78]/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#073A78] dark:bg-sky-500/15 dark:text-sky-300">
              多轮问答 · 第 {Math.max(1, messages.filter((m) => m.role === 'user').length)}/3+ 轮
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
              <ShieldCheck className="h-3 w-3" />
              F2 守护
            </span>
          </div>
        </div>

        {/* 消息流 */}
        <div className="flex-1 space-y-3.5 overflow-y-auto p-4">
          {messages.map((msg) => {
            const isUser = msg.role === 'user';
            const auditExpanded = expandedAuditIds.includes(msg.id);
            const hasAuditDetails =
              !isUser &&
              !msg.isStreaming &&
              ((msg.agentSteps && msg.agentSteps.length > 0) ||
                !!msg.provenance ||
                (msg.citations && msg.citations.length > 0));

            return (
              <div key={msg.id} className={`flex gap-2.5 ${isUser ? 'justify-end' : 'justify-start'}`}>
                {!isUser && (
                  <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#073A78] text-white">
                    <Bot className="h-3.5 w-3.5" />
                  </div>
                )}

                <div
                  className={`max-w-[87%] rounded-2xl px-3.5 py-3 text-xs leading-relaxed ${
                    isUser
                      ? 'bg-[#073A78] text-white'
                      : msg.safetyIntercepted
                        ? 'border border-red-200 bg-red-50/80 text-slate-800 dark:border-red-900/60 dark:bg-red-950/30 dark:text-slate-100'
                        : isDark
                          ? 'border border-[#24324B] bg-[#0E1525]/80 text-slate-100'
                          : 'border border-[#E6E3DC] bg-[#FAF9F6] text-slate-800'
                  }`}
                >
                  {/* 动态思考动画（首字返回前） */}
                  {!isUser && msg.isStreaming && !msg.content && (
                    <div className="flex items-center gap-2 py-1 text-[11px] font-medium text-[#0D9488]">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>正在检索 UFS 档案 → 融合多轮记忆 → 匹配指南与安全门控...</span>
                    </div>
                  )}

                  {msg.safetyIntercepted && (
                    <div className="mb-2 flex flex-wrap items-center gap-1.5 rounded-lg bg-red-600/10 px-2.5 py-1 text-[11px] font-bold text-red-700 dark:text-red-300">
                      <AlertOctagon className="h-3.5 w-3.5" />
                      <span>六类医疗安全门控已拦截</span>
                      {msg.matchedRedLines && msg.matchedRedLines.length > 0 && (
                        <span className="font-normal">
                          （命中：{msg.matchedRedLines.join(' / ')}）
                        </span>
                      )}
                    </div>
                  )}

                  {/* 主角 ①：清晰正文 */}
                  {msg.content && <div className="whitespace-pre-wrap">{msg.content}</div>}
                  {msg.isStreaming && msg.content && (
                    <span className="ml-1 inline-block h-3.5 w-1.5 animate-pulse bg-[#0D9488] align-middle" />
                  )}

                  {/* 主角 ②：结构化 30 秒复诊卡 + 一键工具与座舱联动 */}
                  {!isUser && !msg.isStreaming && msg.visitSummaryText && (
                    <div
                      className={`mt-2.5 rounded-xl border p-3 text-[11px] ${
                        isDark
                          ? 'border-sky-800/60 bg-[#162033] text-slate-200'
                          : 'border-[#073A78]/25 bg-white text-slate-700 shadow-sm'
                      }`}
                    >
                      <div className="mb-1.5 flex items-center justify-between">
                        <span className="font-bold text-[#073A78] dark:text-sky-300">
                          30 秒医院复诊沟通卡
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            handleRunToolAction(msg.id, 'copy_visit_summary', msg.visitSummaryText)
                          }
                          className="inline-flex items-center gap-1 rounded-lg bg-[#073A78] px-2 py-1 text-[10px] font-semibold text-white hover:bg-[#0E4F9E]"
                        >
                          {executedActionKeys.includes(`${msg.id}_copy_visit_summary`) ? (
                            <>
                              <CheckCircle2 className="h-3 w-3" />
                              <span>已复制</span>
                            </>
                          ) : (
                            <>
                              <ClipboardCopy className="h-3 w-3" />
                              <span>复制发给医生</span>
                            </>
                          )}
                        </button>
                      </div>
                      <pre className="whitespace-pre-wrap font-sans text-[10.5px] leading-relaxed opacity-90">
                        {msg.visitSummaryText}
                      </pre>
                    </div>
                  )}

                  {!isUser && !msg.isStreaming && msg.toolActions && msg.toolActions.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {msg.toolActions.map((act) => {
                        const done = executedActionKeys.includes(`${msg.id}_${act.id}`);
                        return (
                          <button
                            key={act.id}
                            type="button"
                            onClick={() =>
                              handleRunToolAction(msg.id, act.id, msg.visitSummaryText)
                            }
                            className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                              done
                                ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                : act.id === 'trigger_soc_alert'
                                  ? 'border-red-300 bg-red-50 text-red-700 hover:bg-red-100 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300'
                                  : 'border-[#073A78]/30 bg-[#073A78]/8 text-[#073A78] hover:bg-[#073A78] hover:text-white dark:border-sky-500/40 dark:bg-sky-500/15 dark:text-sky-300 dark:hover:bg-sky-600 dark:hover:text-white'
                            }`}
                          >
                            {done ? (
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            ) : (
                              <Zap className="h-3.5 w-3.5 text-[#0D9488]" />
                            )}
                            <span>{done ? `${act.label}（已执行）` : act.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* 主角 ③：智能体主动追问 + 快捷多轮回复芯片 */}
                  {!isUser && !msg.isStreaming && msg.followUpQuestion && (
                    <div
                      className={`mt-2.5 space-y-2 rounded-xl border p-2.5 text-[11px] ${
                        isDark
                          ? 'border-[#0D9488]/35 bg-[#0D9488]/10 text-teal-100'
                          : 'border-[#0D9488]/25 bg-[#F0FAF8] text-[#073A78]'
                      }`}
                    >
                      <div className="flex items-start gap-1.5">
                        <HelpCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0D9488]" />
                        <div>
                          <span className="font-bold text-[#0D9488]">智能体追问：</span>
                          <span>{msg.followUpQuestion}</span>
                        </div>
                      </div>

                      {msg.quickReplies && msg.quickReplies.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pl-5">
                          {msg.quickReplies.map((reply) => (
                            <button
                              key={reply}
                              type="button"
                              disabled={isSending}
                              onClick={() => handleSend(reply)}
                              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-left text-[10px] font-medium transition disabled:opacity-50 ${
                                isDark
                                  ? 'border-[#0D9488]/50 bg-[#0E1525]/80 text-teal-200 hover:bg-[#0D9488]/25'
                                  : 'border-[#0D9488]/40 bg-white text-[#073A78] hover:border-[#073A78] hover:bg-[#F5F9FD]'
                              }`}
                            >
                              <Sparkles className="h-2.5 w-2.5 shrink-0 text-[#0D9488]" />
                              <span>{reply}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* 折叠层：推理轨迹 + RFI 三要素溯源 + 指南 + 朗读（默认极简单行，点击按需展开） */}
                  {!isUser && !msg.isStreaming && (
                    <div className="mt-2.5 border-t border-slate-200/60 pt-2 dark:border-[#24324B]">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px]">
                        {hasAuditDetails ? (
                          <button
                            type="button"
                            onClick={() => toggleAuditExpanded(msg.id)}
                            className="inline-flex items-center gap-1 rounded-full bg-slate-200/60 px-2.5 py-0.5 font-medium text-slate-600 transition hover:bg-slate-200 hover:text-[#073A78] dark:bg-slate-800 dark:text-slate-300"
                          >
                            <Cpu className="h-3 w-3 text-[#0D9488]" />
                            <span>
                              {msg.agentSteps ? `${msg.agentSteps.length} 步推理` : '安全溯源'}
                              {msg.f2Score ? ` · F2 ${msg.f2Score.factuality}%` : ''}
                              {' · 来源与边界'}
                            </span>
                            {auditExpanded ? (
                              <ChevronUp className="h-3 w-3" />
                            ) : (
                              <ChevronDown className="h-3 w-3" />
                            )}
                          </button>
                        ) : (
                          <span className="text-slate-400">{msg.modelLabel}</span>
                        )}

                        <button
                          type="button"
                          onClick={() => handleSpeak(msg)}
                          className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-slate-500 transition hover:bg-slate-200/60 hover:text-[#073A78] dark:hover:bg-slate-800"
                        >
                          {speakingId === msg.id ? (
                            <>
                              <VolumeX className="h-3 w-3 text-[#0D9488]" />
                              <span>停止</span>
                            </>
                          ) : (
                            <>
                              <Volume2 className="h-3 w-3" />
                              <span>播报</span>
                            </>
                          )}
                        </button>
                      </div>

                      {auditExpanded && (
                        <div className="mt-2 space-y-2 text-[10px]">
                          {msg.agentSteps && msg.agentSteps.length > 0 && (
                            <div
                              className={`rounded-xl border px-2.5 py-2 ${
                                isDark
                                  ? 'border-[#24324B] bg-[#162033] text-slate-300'
                                  : 'border-[#073A78]/15 bg-[#F5F9FD] text-slate-600'
                              }`}
                            >
                              <div className="mb-1 font-bold text-[#073A78] dark:text-sky-300">
                                Agent 推理与工具检索链路
                              </div>
                              {msg.agentSteps.map((step, idx) => (
                                <div key={idx} className="flex items-start gap-1.5 leading-snug">
                                  <span className="font-mono font-bold text-[#0D9488]">{idx + 1}.</span>
                                  <span>{step}</span>
                                </div>
                              ))}
                            </div>
                          )}

                          {msg.provenance && (
                            <div
                              className={`space-y-1 rounded-xl border p-2.5 ${
                                isDark
                                  ? 'border-[#24324B] bg-[#162033] text-slate-300'
                                  : 'border-[#E6E3DC] bg-white text-slate-600'
                              }`}
                            >
                              <div className="flex items-center gap-1.5">
                                <Database className="h-3 w-3 shrink-0 text-[#073A78] dark:text-sky-400" />
                                <strong className="text-[#073A78] dark:text-sky-300">来源记录：</strong>
                                <span>{msg.provenance.sourceRecord}</span>
                              </div>
                              <div className="flex items-center gap-1.5">
                                <Clock className="h-3 w-3 shrink-0 text-[#0D9488]" />
                                <strong className="text-[#0D9488]">数据时段：</strong>
                                <span>{msg.provenance.timeWindow}</span>
                              </div>
                              <div className="flex items-start gap-1.5">
                                <ShieldAlert className="mt-0.5 h-3 w-3 shrink-0 text-amber-500" />
                                <strong className="shrink-0 text-amber-700 dark:text-amber-300">
                                  适用限制：
                                </strong>
                                <span>{msg.provenance.limitation}</span>
                              </div>
                            </div>
                          )}

                          {msg.citations && msg.citations.length > 0 && (
                            <div className="flex flex-wrap gap-1">
                              {msg.citations.map((c) => (
                                <span
                                  key={c}
                                  className="inline-flex items-center gap-1 rounded-full bg-[#0D9488]/10 px-2 py-0.5 font-medium text-[#0D9488]"
                                >
                                  <BookOpen className="h-2.5 w-2.5" />
                                  {c}
                                </span>
                              ))}
                            </div>
                          )}

                          <div className="flex flex-wrap items-center gap-2 text-slate-400">
                            {msg.modelLabel && <span>{msg.modelLabel}</span>}
                            {msg.latencyMs && <span className="font-mono">TTFT {msg.latencyMs}ms</span>}
                            {msg.f2Score && (
                              <span className="text-emerald-600 dark:text-emerald-400">
                                F2 事实 {msg.f2Score.factuality}% / 忠实 {msg.f2Score.faithfulness}%
                              </span>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {isUser && (
                  <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#0D9488] text-white">
                    <User className="h-3.5 w-3.5" />
                  </div>
                )}
              </div>
            );
          })}
          <div ref={bottomRef} />
        </div>

        {/* 底部输入栏 */}
        <div className="border-t border-slate-200/80 p-3 dark:border-[#24324B]">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleToggleVoice}
              title="座舱语音输入（优先浏览器普通话识别，不支持时自动切换口语案例）"
              className={`rounded-xl border p-2.5 transition ${
                isListening
                  ? 'animate-pulse border-red-400 bg-red-50 text-red-600'
                  : isDark
                    ? 'border-[#24324B] bg-[#0E1525] text-slate-300 hover:bg-slate-800'
                    : 'border-[#E6E3DC] bg-[#F7F6F2] text-slate-600 hover:bg-slate-100'
              }`}
            >
              {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>

            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSend();
              }}
              placeholder={
                isListening
                  ? '正在聆听座舱语音输入...'
                  : '自由输入（如“昨晚只睡了5小时，今早血压142/90”）或点击左侧演示案例...'
              }
              className={`flex-1 rounded-xl border px-3.5 py-2.5 text-xs outline-none transition focus:border-[#073A78] ${
                isDark
                  ? 'border-[#24324B] bg-[#0E1525] text-white placeholder:text-slate-500'
                  : 'border-[#E6E3DC] bg-[#FAF9F6] text-slate-900 placeholder:text-slate-400'
              }`}
            />

            <button
              type="button"
              disabled={!input.trim() || isSending}
              onClick={() => handleSend()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#073A78] px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#0E4F9E] disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              <span>发送</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
