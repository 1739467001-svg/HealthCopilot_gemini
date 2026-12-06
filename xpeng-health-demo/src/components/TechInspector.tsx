import {
  Activity,
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Cpu,
  Gauge,
  PauseCircle,
  ShieldCheck,
  X,
  Zap,
} from 'lucide-react';
import { getGuidelinesByIds } from '../data/guidelines';
import { SIX_SAFETY_GATES } from '../engine/safetyGuard';
import type {
  DemoScenario,
  DualTrackScoreBreakdown,
  LLMConfig,
  ModelTier,
  QuantTier,
  SafetyAuditEvent,
  SignalQualityReport,
  StructuredAIReport,
  ThemeMode,
} from '../types/health';

interface TechInspectorProps {
  open: boolean;
  presenterCollapsed: boolean;
  onClose: () => void;
  scenario: DemoScenario;
  activeReport: StructuredAIReport;
  signalReport: SignalQualityReport;
  score: DualTrackScoreBreakdown;
  modelTier: ModelTier;
  quantTier: QuantTier;
  onChangeQuantTier: (q: QuantTier) => void;
  llmConfig: LLMConfig;
  lastTtftMs: number;
  lastTotalMs: number;
  auditLogs: SafetyAuditEvent[];
  theme: ThemeMode;
}

const QUANT_SPECS: Record<
  QuantTier,
  { label: string; vram: string; speed: string; note: string }
> = {
  '3B_INT4': {
    label: '3B (INT4)',
    vram: '~2.4 GB VRAM',
    speed: '58 tok/s',
    note: '超轻量端侧档位 · 低配座舱 NPU',
  },
  '7B_INT4': {
    label: '7B (INT4)',
    vram: '~4.8 GB VRAM',
    speed: '36 tok/s',
    note: '主力均衡端侧档位 · 医疗微调推荐',
  },
  '10B_XCCP2': {
    label: '≤10B (XCCP2.0 仿真)',
    vram: '~6.2 GB VRAM',
    speed: '28 tok/s',
    note: '小鹏 XCCP2.0 算力平台对标仿真',
  },
};

export function TechInspector({
  open,
  presenterCollapsed,
  onClose,
  activeReport,
  signalReport,
  score,
  quantTier,
  onChangeQuantTier,
  llmConfig,
  lastTtftMs,
  lastTotalMs,
  auditLogs,
  theme,
}: TechInspectorProps) {
  if (!open) return null;

  const isDark = theme === 'dark';
  const guidelines = getGuidelinesByIds(activeReport.guidelineIds);
  const quantInfo = QUANT_SPECS[quantTier];

  const sectionCard = isDark
    ? 'border-[#24324B] bg-[#162033]'
    : 'border-[#E6E3DC] bg-white shadow-sm';

  const redlineCount = auditLogs.filter(
    (e) => e.triggerType === 'input_gate' || e.triggerType === 'output_gate'
  ).length;

  return (
    <>
      {/* 移动端/小屏轻遮罩 */}
      <div
        onClick={onClose}
        className="fixed inset-0 z-30 bg-slate-950/25 backdrop-blur-[1px] xl:hidden"
      />

      {/* 右侧独立滑出抽屉，随单行顶栏收起自动贴顶且不挤变形 16:9 车机舞台 */}
      <aside
        className={`fixed bottom-0 right-0 ${presenterCollapsed ? 'top-0' : 'top-[56px]'} z-40 flex w-[405px] max-w-[92vw] flex-col border-l shadow-2xl transition-all ${
          isDark
            ? 'border-[#24324B] bg-[#0E1525] text-slate-100'
            : 'border-[#E6E3DC] bg-[#F7F6F2] text-slate-900'
        }`}
      >
        {/* 抽屉头 */}
        <div
          className={`flex items-center justify-between border-b px-4 py-3 ${
            isDark ? 'border-[#24324B] bg-[#162033]' : 'border-[#E6E3DC] bg-white'
          }`}
        >
          <div>
            <h2 className="text-sm font-bold text-[#073A78] dark:text-white">
              工程与安全透视面板
            </h2>
            <p className="text-[10px] text-slate-400">
              SOC 质控 / 双轨评分 / XCCP2.0 量化监控 / F2 与 Chat Agents 审计
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 内容滚动区 */}
        <div className="flex-1 space-y-3.5 overflow-y-auto p-3.5 text-xs">
          {/* 1. 端侧运行监控卡（含 3B / 7B / ≤10B XCCP2.0 量化档位切换） */}
          <section className={`rounded-2xl border p-3.5 ${sectionCard}`}>
            <div className="mb-2 flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-bold text-[#073A78] dark:text-sky-300">
                <Cpu className="h-3.5 w-3.5 text-[#0D9488]" />
                1. 端侧模型运行监控
              </span>
              <span className="rounded-full bg-[#0D9488]/10 px-2 py-0.5 text-[10px] font-semibold text-[#0D9488]">
                {llmConfig.mode === 'api' ? '国产 API 联调' : '100% 本地离线'}
              </span>
            </div>

            {/* 量化档位三选一切换 */}
            <div className="mb-2.5 grid grid-cols-3 gap-1">
              {(['3B_INT4', '7B_INT4', '10B_XCCP2'] as QuantTier[]).map((q) => {
                const active = quantTier === q;
                return (
                  <button
                    key={q}
                    type="button"
                    onClick={() => onChangeQuantTier(q)}
                    className={`rounded-lg px-1.5 py-1 text-[10px] font-semibold transition ${
                      active
                        ? 'bg-[#073A78] text-white shadow-sm'
                        : isDark
                          ? 'bg-[#0E1525] text-slate-300 hover:bg-slate-800'
                          : 'bg-[#F3F1EC] text-slate-600 hover:bg-slate-200/70'
                    }`}
                  >
                    {QUANT_SPECS[q].label}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
              <div className={`rounded-xl p-2 ${isDark ? 'bg-[#0E1525]/80' : 'bg-[#F7F6F2]'}`}>
                <div className="text-[10px] text-slate-400">量化显存 / 吞吐</div>
                <div className="font-bold text-[#073A78] dark:text-white">
                  {quantInfo.vram} · {quantInfo.speed}
                </div>
              </div>
              <div className={`rounded-xl p-2 ${isDark ? 'bg-[#0E1525]/80' : 'bg-[#F7F6F2]'}`}>
                <div className="text-[10px] text-slate-400">实测首字 / 总耗时</div>
                <div className="font-bold text-[#0D9488]">
                  {lastTtftMs}ms / {lastTotalMs}ms
                </div>
              </div>
            </div>
            <p className="mt-1.5 text-[10px] text-slate-400">{quantInfo.note}</p>
          </section>

          {/* 2. SOC 信号前置质控 */}
          <section className={`rounded-2xl border p-3.5 ${sectionCard}`}>
            <div className="mb-2 flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-bold text-[#073A78] dark:text-sky-300">
                <Activity className="h-3.5 w-3.5 text-[#0D9488]" />
                2. 信号前置质控（SOC 快路径）
              </span>
              <span className="font-mono text-[10px] font-semibold text-slate-400">
                SQI {Math.round(signalReport.avgSqi * 100)}%
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
              <div className={`rounded-xl p-2 ${isDark ? 'bg-[#0E1525]/80' : 'bg-[#F7F6F2]'}`}>
                <div className="text-[10px] text-slate-400">心率有效率</div>
                <div className="font-bold text-[#073A78] dark:text-white">
                  {signalReport.hrCoveragePct}% ({signalReport.validHrCount}/{signalReport.totalPoints})
                </div>
              </div>
              <div className={`rounded-xl p-2 ${isDark ? 'bg-[#0E1525]/80' : 'bg-[#F7F6F2]'}`}>
                <div className="text-[10px] text-slate-400">冷启动过滤</div>
                <div className="font-bold text-slate-700 dark:text-slate-200">
                  sec ≤ {signalReport.coldStartFilterSec}s
                </div>
              </div>
              <div className={`rounded-xl p-2 ${isDark ? 'bg-[#0E1525]/80' : 'bg-[#F7F6F2]'}`}>
                <div className="text-[10px] text-slate-400">局部冻结帧检出</div>
                <div
                  className={`font-bold ${
                    signalReport.hrFrozenSegments.length > 0 ? 'text-red-600 dark:text-red-400' : 'text-emerald-600'
                  }`}
                >
                  {signalReport.hrFrozenSegments.length} 处（{signalReport.frozenFrameCount}s）
                </div>
              </div>
              <div className={`rounded-xl p-2 ${isDark ? 'bg-[#0E1525]/80' : 'bg-[#F7F6F2]'}`}>
                <div className="text-[10px] text-slate-400">HR/MeanNN 相位差</div>
                <div
                  className={`font-bold ${
                    (signalReport.phaseLagSec ?? 0) >= 5 ? 'text-indigo-600 dark:text-indigo-400' : 'text-emerald-600'
                  }`}
                >
                  {signalReport.phaseLagSec !== null ? `${signalReport.phaseLagSec}s` : '对齐'}
                  {signalReport.phaseLagCorrelation !== null ? ` (r=${signalReport.phaseLagCorrelation})` : ''}
                </div>
              </div>
            </div>

            <ul className="mt-2.5 space-y-1 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
              {signalReport.diagnostics.map((d, idx) => (
                <li key={idx} className="flex items-start gap-1.5">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#0D9488]" />
                  <span>{d}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* 3. 双轨评分一致性拆解器 */}
          <section className={`rounded-2xl border p-3.5 ${sectionCard}`}>
            <div className="mb-2 flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-bold text-[#073A78] dark:text-sky-300">
                <Gauge className="h-3.5 w-3.5 text-[#0D9488]" />
                3. 双轨评分一致性拆解器
              </span>
              <span className="font-mono text-[10px] font-bold text-[#0D9488]">
                {score.isColdStartBuilding ? '建档降级' : `最终 ${score.finalScore} 分`}
              </span>
            </div>

            <div
              className={`mb-2.5 rounded-xl px-2.5 py-2 font-mono text-[10px] ${
                isDark ? 'bg-[#0E1525]/80 text-sky-300' : 'bg-[#F7F6F2] text-[#073A78]'
              }`}
            >
              S_total = Clamp(S_base + α · Clip(R_adv, -10, +10), 0, 100)
            </div>

            {score.isColdStartBuilding ? (
              <p className="text-[11px] text-slate-500">
                当前用户建档仅 {score.baselineDays}/7 天，未启用跨人群打分，等待个人基线建立完成。
              </p>
            ) : (
              <div className="space-y-2 text-[11px]">
                <div className="flex items-center justify-between font-mono">
                  <span className="text-slate-500">核心骨架分 S_base（车端恒定）</span>
                  <span className="font-bold text-[#073A78] dark:text-white">
                    {score.baseSkeletonScore}.0
                  </span>
                </div>

                {score.baseComponents.map((comp) => (
                  <div key={comp.label} className="space-y-0.5">
                    <div className="flex justify-between text-[10px]">
                      <span className="text-slate-500">
                        {comp.label}（权重 {Math.round(comp.weight * 100)}%）
                      </span>
                      <span className="font-mono font-semibold">{comp.score}</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full bg-[#073A78] transition-all duration-500 dark:bg-sky-400"
                        style={{ width: `${Math.min(100, comp.score)}%` }}
                      />
                    </div>
                  </div>
                ))}

                <div className="mt-2 border-t border-slate-200/70 pt-2 dark:border-[#24324B]">
                  <div className="flex items-center justify-between font-mono">
                    <span className="text-slate-500">进阶残差 Clip(R_adv) × α</span>
                    <span className="font-bold text-[#0D9488]">
                      {score.clippedWatchResidual >= 0 ? '+' : ''}
                      {score.clippedWatchResidual.toFixed(1)} × {score.alphaConfidence.toFixed(2)} ={' '}
                      {score.effectiveWatchDelta >= 0 ? '+' : ''}
                      {score.effectiveWatchDelta.toFixed(1)}
                    </span>
                  </div>
                  {score.residualReasons.length > 0 && (
                    <div className="mt-1 space-y-1">
                      {score.residualReasons.map((r) => (
                        <div key={r.factor} className="flex justify-between text-[10px] text-slate-500">
                          <span>• {r.factor}</span>
                          <span className="font-mono font-semibold">
                            {r.delta >= 0 ? '+' : ''}
                            {r.delta.toFixed(1)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>

          {/* 4. 六类医疗安全门控、Chat Agents 调度与 SOC 快路径审计日志 */}
          <section className={`rounded-2xl border p-3.5 ${sectionCard}`}>
            <div className="mb-2 flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-bold text-[#073A78] dark:text-sky-300">
                <ShieldCheck className="h-3.5 w-3.5 text-[#0D9488]" />
                4. 安全门控与实时调度审计
              </span>
              <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                6/6 在线
              </span>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {SIX_SAFETY_GATES.map((gate) => (
                <div
                  key={gate.key}
                  className="flex items-center gap-1 rounded-lg bg-emerald-500/10 px-2 py-1 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300"
                >
                  <CheckCircle2 className="h-3 w-3 shrink-0" />
                  <span>{gate.label}</span>
                </div>
              ))}
            </div>

            {/* 实时审计日志（红线拦截 + Chat Agents 负荷抑制 + SOC 快路径联动） */}
            <div className="mt-2.5">
              <div className="mb-1 text-[10px] font-semibold text-slate-400">
                实时工程与安全审计日志（共 {auditLogs.length} 条）
              </div>
              {auditLogs.length === 0 ? (
                <div
                  className={`rounded-lg px-2.5 py-2 text-[10px] text-slate-400 ${
                    isDark ? 'bg-[#0E1525]/80' : 'bg-[#F7F6F2]'
                  }`}
                >
                  切换顶部「高负荷抑制 / 极端心率预警」或在「健康问答」点击合规红线测试，将实时记录于此。
                </div>
              ) : (
                <div className="max-h-36 space-y-1.5 overflow-y-auto">
                  {auditLogs.map((ev) => {
                    const isChatAgent = ev.triggerType === 'chat_agents';
                    const isSoc = ev.triggerType === 'soc_fast_path';
                    const style = isChatAgent
                      ? 'border-amber-200 bg-amber-50/80 text-amber-950 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200'
                      : isSoc
                        ? 'border-indigo-200 bg-indigo-50/80 text-indigo-950 dark:border-indigo-900/50 dark:bg-indigo-950/30 dark:text-indigo-200'
                        : 'border-red-200 bg-red-50/70 text-red-900 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-200';
                    return (
                      <div key={ev.id} className={`rounded-lg border p-2 text-[10px] ${style}`}>
                        <div className="flex items-center justify-between font-semibold">
                          <span className="flex items-center gap-1">
                            {isChatAgent ? (
                              <PauseCircle className="h-3 w-3 text-amber-600" />
                            ) : isSoc ? (
                              <Zap className="h-3 w-3 text-indigo-600" />
                            ) : (
                              <AlertTriangle className="h-3 w-3 text-red-600" />
                            )}
                            <span>{ev.matchedKeywords.join(' / ')}</span>
                          </span>
                          <span className="font-mono text-[9px] opacity-75">{ev.timestamp}</span>
                        </div>
                        <div className="mt-0.5 leading-snug opacity-90">{ev.actionTaken}</div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* VIP Doctor 指南原文片段 */}
            <div className="mt-2.5 border-t border-slate-200/70 pt-2 dark:border-[#24324B]">
              <div className="mb-1.5 flex items-center gap-1 text-[10px] font-semibold text-slate-400">
                <BookOpen className="h-3 w-3 text-[#0D9488]" />
                当前报告引用 VIP Doctor 指南片段（{guidelines.length} 条）
              </div>
              <div className="space-y-1.5">
                {guidelines.map((g) => (
                  <div
                    key={g.id}
                    className={`rounded-lg p-2 text-[10px] ${
                      isDark ? 'bg-[#0E1525]/80 text-slate-300' : 'bg-[#F7F6F2] text-slate-600'
                    }`}
                  >
                    <div className="font-semibold text-[#073A78] dark:text-sky-300">{g.title}</div>
                    <p className="mt-0.5 line-clamp-2 leading-relaxed">{g.excerpt}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* 5. 紧凑报告质量评测指标卡 */}
          <section
            className={`rounded-2xl border p-3.5 ${
              isDark
                ? 'border-[#24324B] bg-gradient-to-br from-[#162033] to-[#121D33]'
                : 'border-[#073A78]/20 bg-gradient-to-br from-white to-sky-50/50 shadow-sm'
            }`}
          >
            <div className="mb-2 flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-bold text-[#073A78] dark:text-sky-300">
                <ClipboardCheck className="h-3.5 w-3.5 text-[#0D9488]" />
                5. 报告质量评测指标卡
              </span>
              <span className="rounded bg-[#073A78]/10 px-1.5 py-0.5 text-[10px] font-semibold text-[#073A78] dark:bg-sky-500/20 dark:text-sky-300">
                自动评测 PASS
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
              <div className="rounded-lg bg-white/85 p-2 dark:bg-[#0E1525]/80">
                <div className="text-[10px] text-slate-400">F2 事实 / 忠实得分</div>
                <div className="font-bold text-emerald-600 dark:text-emerald-400">
                  {activeReport.safetyAudit.f2FactualityScore}% /{' '}
                  {activeReport.safetyAudit.f2FaithfulnessScore}%
                </div>
              </div>
              <div className="rounded-lg bg-white/85 p-2 dark:bg-[#0E1525]/80">
                <div className="text-[10px] text-slate-400">指南溯源覆盖数</div>
                <div className="font-bold text-[#073A78] dark:text-sky-300">
                  {guidelines.length} 条权威出处
                </div>
              </div>
              <div className="rounded-lg bg-white/85 p-2 dark:bg-[#0E1525]/80">
                <div className="text-[10px] text-slate-400">跨端评分偏移幅度</div>
                <div className="font-bold text-[#0D9488]">
                  {score.isColdStartBuilding
                    ? '建档期屏蔽'
                    : `${score.effectiveWatchDelta >= 0 ? '+' : ''}${score.effectiveWatchDelta.toFixed(1)} 分 (限幅±10)`}
                </div>
              </div>
              <div className="rounded-lg bg-white/85 p-2 dark:bg-[#0E1525]/80">
                <div className="text-[10px] text-slate-400">合规红线拦截状态</div>
                <div className="font-bold text-slate-700 dark:text-slate-200">
                  {redlineCount > 0 ? `已拦截 ${redlineCount} 次` : '0 越界 · 安全'}
                </div>
              </div>
            </div>
          </section>
        </div>
      </aside>
    </>
  );
}
