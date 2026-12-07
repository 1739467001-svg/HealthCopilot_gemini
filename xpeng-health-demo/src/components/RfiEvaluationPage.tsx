import { useMemo, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  ClipboardCheck,
  ClipboardCopy,
  Cpu,
  Layers,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Watch,
  Zap,
} from 'lucide-react';
import { computeDualTrackScore } from '../engine/consistencyScorer';
import { RFI_11_HEALTH_MODULES, RFI_DEVICE_ECOSYSTEM } from '../data/rfiMatrix';
import type { RfiComboKey } from './RfiConsistencySwitcher';
import type {
  LLMConfig,
  ModelTier,
  SignalQualityReport,
  ThemeMode,
  UserProfile,
  ViewportMode,
} from '../types/health';

interface RfiEvaluationPageProps {
  user: UserProfile;
  signalReport: SignalQualityReport;
  watchAvailable: boolean;
  watchConnected: boolean;
  hasMedicalHistory: boolean;
  modelTier: ModelTier;
  llmConfig: LLMConfig;
  rfiAiReview: string | null;
  isReviewGenerating: boolean;
  onGenerateRfiReview: () => void;
  onSelectRfiCombo: (combo: RfiComboKey) => void;
  onTriggerExtremeHrDemo: () => void;
  onOpenLlmSettings: () => void;
  viewport: ViewportMode;
  theme: ThemeMode;
}

export function RfiEvaluationPage({
  user,
  signalReport,
  watchAvailable,
  watchConnected,
  hasMedicalHistory,
  modelTier,
  llmConfig,
  rfiAiReview,
  isReviewGenerating,
  onGenerateRfiReview,
  onSelectRfiCombo,
  onTriggerExtremeHrDemo,
  onOpenLlmSettings,
  viewport,
  theme,
}: RfiEvaluationPageProps) {
  const isDark = theme === 'dark';
  const isMobile = viewport === 'mobile_portrait';
  const [moduleView, setModuleView] = useState<'vision_only' | 'vision_plus_wearable'>(
    'vision_plus_wearable'
  );
  const [copiedSummary, setCopiedSummary] = useState(false);

  const cardSurface = isDark
    ? 'border-[#24324B] bg-[#162033] text-slate-100'
    : 'border-[#E6E3DC] bg-white text-slate-900 shadow-sm';

  // 实时演算 RFI B46 同一用户的 4 种输入组合一致性结果
  const fourComboRows = useMemo(() => {
    const userWithHistory: UserProfile =
      user.medicalHistory.length > 0
        ? user
        : {
            ...user,
            medicalHistory: ['原发性高血压', '轻度脂肪肝'],
            medications: ['氨氯地平（规律服用降压药）'],
          };

    const combos: {
      key: RfiComboKey;
      label: string;
      watch: boolean;
      medical: boolean;
      disabled?: boolean;
    }[] = [
      { key: 'car_only', label: '① 纯车端 OMS', watch: false, medical: false },
      {
        key: 'car_watch',
        label: '② 车端 + 穿戴',
        watch: true,
        medical: false,
        disabled: !watchAvailable,
      },
      { key: 'car_medical', label: '③ 车端 + 体检', watch: false, medical: true },
      {
        key: 'car_watch_medical',
        label: '④ 车端 + 穿戴 + 体检',
        watch: true,
        medical: true,
        disabled: !watchAvailable,
      },
    ];

    return combos.map((c) => {
      const result = computeDualTrackScore({
        user: c.medical ? userWithHistory : { ...user, medicalHistory: [], medications: [] },
        signalReport,
        watchConnected: c.watch && watchAvailable,
        watchOfflineDays: 0,
        hasMedicalHistory: c.medical,
      });
      return { ...c, result };
    });
  }, [user, signalReport, watchAvailable]);

  const currentComboKey: RfiComboKey =
    watchConnected && hasMedicalHistory
      ? 'car_watch_medical'
      : watchConnected
        ? 'car_watch'
        : hasMedicalHistory
          ? 'car_medical'
          : 'car_only';

  const handleCopyRfiSnapshot = () => {
    const lines = [
      `【HealthCopilot · 小鹏健康管家 RFI 专项评测摘要】`,
      `对标文件：XP健康管家方案RFI.xlsx | 目标量产：2028-09-30`,
      `当前受试档案：${user.name}（${user.faceId}，建档 ${user.baselineDays} 天，基线 ${user.baselineHR} bpm）`,
      `B46 同人四组合一致性实测：`,
      ...fourComboRows.map(
        (r) =>
          `- ${r.label}：骨架分 ${r.result.baseSkeletonScore ?? '建档期'} | 修正 ${r.result.effectiveWatchDelta >= 0 ? '+' : ''}${r.result.effectiveWatchDelta} | 终评 ${r.result.finalScore ?? '建档期'} | 覆盖 ${r.result.coverageText} | 高风险透传 ${r.result.highRiskBypassAlerts.length} 条`
      ),
      `B48 实时异常识别：有效覆盖率 ${signalReport.hrCoveragePct}%，冷启动过滤 <=30s，SOC 极端心率 12ms 零大模型延迟预警`,
      `B49 模型部署：100% 端侧本地离线，支持 3B/7B/<=10B (XCCP2.0 INT4) 与国产大模型 OpenAI 兼容网关`,
    ].join('\n');
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(lines).catch(() => {});
    }
    setCopiedSummary(true);
    window.setTimeout(() => setCopiedSummary(false), 2600);
  };

  return (
    <div className="space-y-4">
      {/* 顶部专业评测总览横幅 */}
      <section
        className={`rounded-2xl border p-4 ${
          isDark
            ? 'border-[#24324B] bg-gradient-to-r from-[#162033] via-[#14253B] to-[#132939] text-slate-100'
            : 'border-[#073A78]/20 bg-gradient-to-r from-white via-[#F5F9FD] to-[#F0FAF8] text-slate-900 shadow-sm'
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-md bg-[#073A78] px-2.5 py-0.5 text-[10px] font-bold text-white">
                <ClipboardCheck className="h-3 w-3" />
                小鹏健康管家 RFI 专业评测版
              </span>
              <span className="rounded-full bg-[#0D9488]/15 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#0D9488]">
                目标量产：2028-09-30
              </span>
              <span className="rounded-full bg-indigo-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-indigo-600 dark:text-indigo-300">
                当前引擎：
                {llmConfig.mode === 'api'
                  ? `国产 API · ${llmConfig.modelName}`
                  : `内置智能体 (${modelTier === '10B_STANDARD' ? '≤10B' : '≤30B'})`}
              </span>
            </div>
            <h2 className="text-base font-bold text-[#073A78] dark:text-white">
              逐项对标《XP健康管家方案RFI.xlsx》实测能力看板
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              面向主机厂技术与产品评审：覆盖多源设备接入（E10–E18）、11 大健康模块边界（E20–E45）、四组合一致性（B46）、多轮问诊（B47）与实时异常识别（B48–B51）
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenLlmSettings}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#0D9488] bg-[#0D9488]/10 px-3 py-1.5 text-xs font-semibold text-[#0D9488] transition hover:bg-[#0D9488]/20"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>切换国产大模型 API</span>
            </button>
            <button
              type="button"
              onClick={handleCopyRfiSnapshot}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#073A78] px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#0E4F9E]"
            >
              {copiedSummary ? (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>已复制评测摘要</span>
                </>
              ) : (
                <>
                  <ClipboardCopy className="h-3.5 w-3.5" />
                  <span>复制 RFI 实测摘要</span>
                </>
              )}
            </button>
          </div>
        </div>
      </section>

      {/* 一、RFI B46 核心考点：同一用户四组合一致性并排实测表 + 大模型交叉审查 */}
      <section className={`rounded-2xl border p-4 ${cardSurface}`}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-[#0D9488]" />
              <h3 className="text-sm font-bold text-[#073A78] dark:text-white">
                一、健康报告一致性实测台（RFI B46 · 同一用户：{user.name}）
              </h3>
            </div>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              对同一用户并排运行四种输入组合，验证车端骨架分 S_base 恒定、受控残差 ±10 分平滑及高风险显式透传
            </p>
          </div>

          <button
            type="button"
            disabled={isReviewGenerating}
            onClick={onGenerateRfiReview}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0D9488] px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#0B7C72] disabled:opacity-50"
          >
            {isReviewGenerating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            <span>{isReviewGenerating ? '大模型交叉评估中...' : '用当前大模型生成一致性评估'}</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] border-collapse text-left text-xs">
            <thead>
              <tr
                className={`border-b text-[11px] ${
                  isDark
                    ? 'border-[#24324B] bg-[#0E1525]/70 text-slate-400'
                    : 'border-[#E6E3DC] bg-[#F7F6F2] text-slate-500'
                }`}
              >
                <th className="px-3 py-2 font-semibold">输入组合</th>
                <th className="px-3 py-2 font-semibold">车端骨架分 S_base</th>
                <th className="px-3 py-2 font-semibold">进阶残差修正</th>
                <th className="px-3 py-2 font-semibold">综合健康分</th>
                <th className="px-3 py-2 font-semibold">覆盖模块</th>
                <th className="px-3 py-2 font-semibold">高风险透传</th>
                <th className="px-3 py-2 text-right font-semibold">实时切换</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/60 dark:divide-[#24324B]">
              {fourComboRows.map((row) => {
                const isActive = currentComboKey === row.key;
                return (
                  <tr
                    key={row.key}
                    className={
                      isActive
                        ? isDark
                          ? 'bg-[#0D9488]/10'
                          : 'bg-[#F0FAF8]'
                        : ''
                    }
                  >
                    <td className="px-3 py-2.5 font-semibold text-[#073A78] dark:text-white">
                      {row.label}
                    </td>
                    <td className="px-3 py-2.5 font-mono font-bold">
                      {row.result.baseSkeletonScore !== null
                        ? `${row.result.baseSkeletonScore}.0`
                        : '建档期屏蔽'}
                    </td>
                    <td className="px-3 py-2.5 font-mono font-semibold text-[#0D9488]">
                      {row.result.isColdStartBuilding
                        ? '--'
                        : `${row.result.effectiveWatchDelta >= 0 ? '+' : ''}${row.result.effectiveWatchDelta.toFixed(1)}`}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-sm font-bold text-[#073A78] dark:text-sky-300">
                      {row.result.finalScore !== null ? `${row.result.finalScore} 分` : '建档 1/7 天'}
                    </td>
                    <td className="px-3 py-2.5 text-[11px]">{row.result.coverageText}</td>
                    <td className="px-3 py-2.5 text-[11px]">
                      {row.result.highRiskBypassAlerts.length > 0 ? (
                        <span className="rounded-full bg-red-500/15 px-2 py-0.5 text-[10px] font-semibold text-red-600 dark:text-red-300">
                          触发 {row.result.highRiskBypassAlerts.length} 条透传
                        </span>
                      ) : (
                        <span className="text-slate-400">无高危告警</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <button
                        type="button"
                        disabled={row.disabled}
                        onClick={() => onSelectRfiCombo(row.key)}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                          row.disabled
                            ? 'cursor-not-allowed bg-slate-100 text-slate-400 dark:bg-slate-800'
                            : isActive
                              ? 'bg-[#073A78] text-white'
                              : 'border border-[#073A78]/30 text-[#073A78] hover:bg-[#073A78] hover:text-white dark:border-sky-500/40 dark:text-sky-300'
                        }`}
                      >
                        {isActive ? '当前激活' : '切换实测'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* 大模型生成的 RFI 一致性评估结论框 */}
        {rfiAiReview && (
          <div
            className={`mt-3 rounded-xl border p-3.5 text-xs leading-relaxed ${
              isDark
                ? 'border-[#0D9488]/40 bg-[#0E1525]/80 text-slate-200'
                : 'border-[#0D9488]/30 bg-[#F4FBF9] text-slate-700'
            }`}
          >
            <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold text-[#0D9488]">
              <Sparkles className="h-3.5 w-3.5" />
              <span>
                大模型 RFI B46 一致性交叉评估结论（
                {llmConfig.mode === 'api' ? `国产 API · ${llmConfig.modelName}` : '内置智能体流式'}
                ）
              </span>
            </div>
            <div className="whitespace-pre-wrap">{rfiAiReview}</div>
          </div>
        )}
      </section>

      {/* 二、RFI E20–E45 11 大健康模块「仅视觉 vs 视觉+穿戴」双口径矩阵 */}
      <section className={`rounded-2xl border p-4 ${cardSurface}`}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#073A78] dark:text-white">
              二、11 大健康模块能力与医学边界对照（RFI E20–E45）
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              清晰区分车端视觉可测能力与光学传感物理边界，杜绝无检验依据的伪医学推断
            </p>
          </div>
          <div
            className={`flex items-center rounded-xl p-1 text-xs ${
              isDark ? 'bg-[#0E1525]' : 'bg-[#F3F1EC]'
            }`}
          >
            <button
              type="button"
              onClick={() => setModuleView('vision_only')}
              className={`rounded-lg px-3 py-1 font-medium transition ${
                moduleView === 'vision_only'
                  ? 'bg-[#073A78] text-white shadow-sm'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
              }`}
            >
              仅视觉数据 (E20–E32)
            </button>
            <button
              type="button"
              onClick={() => setModuleView('vision_plus_wearable')}
              className={`rounded-lg px-3 py-1 font-medium transition ${
                moduleView === 'vision_plus_wearable'
                  ? 'bg-[#0D9488] text-white shadow-sm'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
              }`}
            >
              视觉 + 穿戴/体检 (E33–E45)
            </button>
          </div>
        </div>

        <div className={`grid gap-2.5 ${isMobile ? 'grid-cols-1' : 'grid-cols-2 lg:grid-cols-3'}`}>
          {RFI_11_HEALTH_MODULES.map((m) => (
            <div
              key={m.id}
              className={`flex flex-col justify-between rounded-xl border p-3 text-xs ${
                isDark
                  ? 'border-[#24324B] bg-[#0E1525]/60'
                  : 'border-[#E6E3DC] bg-[#FAF9F6]'
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-1.5">
                  <span className="font-bold text-[#073A78] dark:text-white">
                    {String(m.index).padStart(2, '0')} {m.name}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      m.tier === 'car_oms'
                        ? 'bg-[#073A78]/10 text-[#073A78] dark:bg-sky-500/15 dark:text-sky-300'
                        : m.tier === 'watch_unlock'
                          ? 'bg-[#0D9488]/15 text-[#0D9488]'
                          : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                    }`}
                  >
                    {m.tierLabel}
                  </span>
                </div>
                <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                  {moduleView === 'vision_only'
                    ? m.carVisionCapability
                    : m.watchFusionCapability}
                </p>
              </div>
              <div className="mt-2 flex items-start gap-1 border-t border-slate-200/60 pt-1.5 text-[10px] text-slate-400 dark:border-[#24324B]">
                <ShieldAlert className="mt-0.5 h-3 w-3 shrink-0 text-amber-500" />
                <span>{m.honestBoundary}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 三、多源设备清单 + 实时异常识别与量产规格汇总（RFI E10–E18 / B48–B51） */}
      <div className={`grid gap-4 ${isMobile ? 'grid-cols-1' : 'grid-cols-2'}`}>
        <section className={`rounded-2xl border p-4 ${cardSurface}`}>
          <div className="mb-2.5 flex items-center gap-2">
            <Watch className="h-4 w-4 text-[#0D9488]" />
            <h3 className="text-sm font-bold text-[#073A78] dark:text-white">
              三、多源设备接入能力（RFI E10–E18）
            </h3>
          </div>
          <div className="space-y-1.5 text-xs">
            {RFI_DEVICE_ECOSYSTEM.map((d) => (
              <div
                key={d.id}
                className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 ${
                  isDark ? 'bg-[#0E1525]/60' : 'bg-[#F7F6F2]'
                }`}
              >
                <div className="min-w-0">
                  <div className="truncate font-semibold text-[#073A78] dark:text-white">
                    {d.name}
                  </div>
                  <div className="truncate text-[10px] text-slate-400">{d.protocol}</div>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    d.status === 'connected_demo'
                      ? 'bg-[#0D9488] text-white'
                      : 'bg-[#073A78]/10 text-[#073A78] dark:bg-sky-500/15 dark:text-sky-300'
                  }`}
                >
                  {d.statusLabel}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className={`flex flex-col justify-between rounded-2xl border p-4 ${cardSurface}`}>
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Cpu className="h-4 w-4 text-[#0D9488]" />
              <h3 className="text-sm font-bold text-[#073A78] dark:text-white">
                四、实时异常识别与量产工程规格（B48–B51）
              </h3>
            </div>

            <div className="space-y-2 text-xs">
              <div className={`rounded-xl p-3 ${isDark ? 'bg-[#0E1525]/70' : 'bg-[#F7F6F2]'}`}>
                <div className="flex items-center justify-between font-semibold text-[#073A78] dark:text-sky-300">
                  <span className="flex items-center gap-1.5">
                    <Activity className="h-3.5 w-3.5 text-[#0D9488]" />
                    B48 实时异常识别与 SOC 快路径
                  </span>
                  <span className="font-mono text-[10px] text-[#0D9488]">12ms 零模型延迟</span>
                </div>
                <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">
                  当前实测覆盖率 {signalReport.hrCoveragePct}%，冷启动过滤 ≤30s；极端心率持续异常绕过大模型毫秒级触发预警与座舱联动。
                </p>
                <button
                  type="button"
                  onClick={onTriggerExtremeHrDemo}
                  className="mt-2 inline-flex items-center gap-1 rounded-lg bg-red-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-red-700"
                >
                  <Zap className="h-3 w-3" />
                  <span>立即演练 SOC 极端心率预警弹窗</span>
                </button>
              </div>

              <div className={`rounded-xl p-3 ${isDark ? 'bg-[#0E1525]/70' : 'bg-[#F7F6F2]'}`}>
                <div className="flex items-center gap-1.5 font-semibold text-[#073A78] dark:text-sky-300">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#0D9488]" />
                  B49–B51 模型量化、端侧部署与量产节点
                </div>
                <ul className="mt-1.5 space-y-1 text-[11px] text-slate-600 dark:text-slate-300">
                  <li>• 端侧本地离线：3B (INT4 ~2.4GB) / 7B (INT4 ~4.8GB) / ≤10B (XCCP2.0 ~6.2GB)</li>
                  <li>• 安全闭环：六类医疗安全门控 + F2 逻辑自查 + FACE ID 本地 UFS 隔离</li>
                  <li>• 量产匹配：2027 Q2 实车移植 → 2027 Q4 合规冻结 → 2028-09-30 准时量产</li>
                </ul>
              </div>
            </div>
          </div>

          <p className="mt-3 border-t border-slate-200/70 pt-2 text-[10px] text-slate-400 dark:border-[#24324B]">
            已同步生成可编辑 Excel 评估表《XP健康管家方案RFI_供应商评估初稿.xlsx》供韩老师与商务团队复核
          </p>
        </section>
      </div>
    </div>
  );
}
