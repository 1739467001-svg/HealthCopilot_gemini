import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Brain,
  CheckCircle2,
  CloudSun,
  HeartPulse,
  Lock,
  MoonStar,
  PauseCircle,
  ShieldAlert,
  Sparkles,
  Stethoscope,
  UserCheck,
  Wind,
} from 'lucide-react';
import { AnimatedNumber } from './AnimatedNumber';
import { RfiConsistencySwitcher, type RfiComboKey } from './RfiConsistencySwitcher';
import { RfiModulesMatrix } from './RfiModulesMatrix';
import type {
  DemoScenario,
  DrivingMode,
  DualTrackScoreBreakdown,
  FaceProfileMode,
  HealthModuleCard,
  NavTab,
  ScenarioId,
  ThemeMode,
  ViewportMode,
} from '../types/health';

interface OverviewPageProps {
  scenario: DemoScenario;
  score: DualTrackScoreBreakdown;
  modules: HealthModuleCard[];
  watchAvailable: boolean;
  watchConnected: boolean;
  watchOfflineDays: number;
  hasMedicalHistory: boolean;
  drivingMode: DrivingMode;
  faceProfile: FaceProfileMode;
  cabinTempC: number;
  viewport: ViewportMode;
  theme: ThemeMode;
  profileSwitchToast: string | null;
  onSelectScenario: (id: ScenarioId) => void;
  onSelectRfiCombo: (combo: RfiComboKey) => void;
  onNavigate: (tab: NavTab) => void;
}

const MODULE_ICONS: Record<HealthModuleCard['id'], typeof HeartPulse> = {
  cardio: HeartPulse,
  fatigue: Activity,
  autonomic: Brain,
  respiration: Wind,
  sleep: MoonStar,
  chronic_special: Stethoscope,
};

const PASSENGER_SHORTCUTS: { faceId: string; name: string; role: string; targetScenario: ScenarioId }[] = [
  { faceId: 'FACE_ID_01', name: '张先生 (S1)', role: '新用户 1/7天', targetScenario: 'S1' },
  { faceId: 'FACE_ID_02', name: '周女士 (S2/S3)', role: '主驾 18天', targetScenario: 'S2' },
  { faceId: 'FACE_ID_03', name: '李先生 (S4)', role: '慢病增强 24天', targetScenario: 'S4' },
];

export function OverviewPage({
  scenario,
  score,
  modules,
  watchAvailable,
  watchConnected,
  watchOfflineDays,
  hasMedicalHistory,
  drivingMode,
  faceProfile,
  cabinTempC,
  viewport,
  theme,
  profileSwitchToast,
  onSelectScenario,
  onSelectRfiCombo,
  onNavigate,
}: OverviewPageProps) {
  const isDark = theme === 'dark';
  const isMobile = viewport === 'mobile_portrait';
  const isFamilyMode = faceProfile === 'family_member';

  const cardSurface = isDark
    ? 'border-[#24324B] bg-[#162033] text-slate-100'
    : 'border-[#E6E3DC] bg-white text-slate-900 shadow-sm';

  const ringRadius = 56;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringPct = score.finalScore !== null ? score.finalScore / 100 : score.baselineDays / 7;
  const ringOffset = ringCircumference * (1 - Math.max(0.05, Math.min(1, ringPct)));

  const ringStroke =
    score.finalScore === null
      ? '#0D9488'
      : score.finalScore >= 85
        ? '#0D9488'
        : score.finalScore >= 78
          ? '#073A78'
          : '#D97706';

  return (
    <div className="space-y-4">
      {/* 顶部行车静默守护呼吸态指示 + FACE ID 档案隔离栏 */}
      <div className={`rounded-2xl border p-3.5 ${cardSurface}`}>
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {/* 极简低干扰呼吸态提示（不跳动显示实时心率数值） */}
          <div className="flex flex-wrap items-center gap-2">
            {drivingMode === 'normal_cruise' && (
              <span className="inline-flex items-center gap-2 rounded-full bg-[#0D9488]/10 px-3 py-1 text-xs font-semibold text-[#0D9488]">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#0D9488] opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-[#0D9488]" />
                </span>
                OMS 静默守护中 · 行车不打扰
              </span>
            )}
            {drivingMode === 'high_load' && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-700 dark:text-amber-300">
                <PauseCircle className="h-3.5 w-3.5" />
                高负荷驾驶工况 · Chat Agents 已抑制非紧急推送
              </span>
            )}
            {drivingMode === 'extreme_hr' && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-red-500/15 px-3 py-1 text-xs font-semibold text-red-600 dark:text-red-300">
                <ShieldAlert className="h-3.5 w-3.5" />
                SOC 快路径极端心率预警触发中
              </span>
            )}

            {isFamilyMode ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#073A78]/10 px-3 py-1 text-xs font-semibold text-[#073A78] dark:bg-sky-500/15 dark:text-sky-300">
                <Lock className="h-3 w-3" />
                独立 UFS 家庭成员档案 · 与主驾数据严格隔离
              </span>
            ) : (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="hidden items-center gap-1 text-[11px] font-medium text-slate-400 md:flex">
                  <UserCheck className="h-3.5 w-3.5 text-[#0D9488]" />
                  演示档案：
                </span>
                {PASSENGER_SHORTCUTS.map((p) => {
                  const active = scenario.user.faceId === p.faceId;
                  return (
                    <button
                      key={p.faceId}
                      type="button"
                      onClick={() => onSelectScenario(p.targetScenario)}
                      className={`flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition ${
                        active
                          ? 'border-[#073A78] bg-[#073A78] text-white shadow-sm'
                          : isDark
                            ? 'border-[#24324B] bg-[#0E1525] text-slate-300 hover:border-slate-500'
                            : 'border-[#E6E3DC] bg-[#F7F6F2] text-slate-600 hover:border-[#073A78]/50 hover:bg-white'
                      }`}
                    >
                      <span>{p.name}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0D9488]/10 px-3 py-1 text-xs font-semibold text-[#0D9488]">
            <CheckCircle2 className="h-3.5 w-3.5" />
            {watchConnected
              ? scenario.user.medicalHistory.length > 0
                ? `多源融合 + 体检病史（覆盖 ${score.coverageText}）`
                : `车端 + 华为手表融合（覆盖 ${score.coverageText}）`
              : `车端 OMS 基础监测（覆盖 ${score.coverageText}）`}
          </span>
        </div>

        {profileSwitchToast && (
          <div className="mt-2.5 flex items-center gap-1.5 rounded-xl bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
            <Lock className="h-3.5 w-3.5" />
            <span>{profileSwitchToast}</span>
          </div>
        )}
      </div>

      {/* 高风险显式透传警告卡片（不被平滑评分掩盖） */}
      {score.highRiskBypassAlerts.map((alert) => (
        <div
          key={alert.title}
          className="rounded-2xl border border-red-200 bg-red-50/90 p-4 text-red-950 shadow-sm dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-100"
        >
          <div className="flex items-start gap-3">
            <div className="mt-0.5 rounded-xl bg-red-600 p-2 text-white shadow-sm">
              <ShieldAlert className="h-4 w-4" />
            </div>
            <div className="flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-bold text-red-700 dark:text-red-300">{alert.title}</h3>
                <span className="rounded-full bg-red-600/15 px-2 py-0.5 text-[10px] font-semibold text-red-700 dark:text-red-300">
                  显式透传 · 不受平滑算法掩盖
                </span>
              </div>
              <p className="text-xs leading-relaxed text-red-900/90 dark:text-red-200">{alert.detail}</p>
              <p className="text-xs font-medium text-red-700 dark:text-red-300">{alert.action}</p>
            </div>
          </div>
        </div>
      ))}

      {/* RFI 核心评测 B46：同一用户四组合输入一致性实时对照 */}
      <RfiConsistencySwitcher
        userName={scenario.user.name}
        watchAvailable={watchAvailable}
        watchConnected={watchConnected}
        hasMedicalHistory={hasMedicalHistory}
        score={score}
        onSelectCombo={onSelectRfiCombo}
        viewport={viewport}
        theme={theme}
      />

      {/* 综合健康评分仪表盘 + 环境主动健康贴士（受 Chat Agents 高负荷抑制控制） */}
      <div className={`grid gap-4 ${isMobile ? 'grid-cols-1' : 'grid-cols-12'}`}>
        <div className={`rounded-2xl border p-5 ${cardSurface} ${isMobile ? '' : 'col-span-8'}`}>
          <div className={`flex ${isMobile ? 'flex-col items-center text-center' : 'items-center'} gap-6`}>
            {/* 环形仪表盘 */}
            <div className="relative flex h-36 w-36 shrink-0 items-center justify-center">
              <svg className="h-36 w-36 -rotate-90" viewBox="0 0 132 132">
                <circle
                  cx="66"
                  cy="66"
                  r={ringRadius}
                  fill="none"
                  stroke={isDark ? '#24324B' : '#E6E3DC'}
                  strokeWidth="10"
                />
                <circle
                  cx="66"
                  cy="66"
                  r={ringRadius}
                  fill="none"
                  stroke={ringStroke}
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  className="transition-all duration-700 ease-out"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                {score.isColdStartBuilding ? (
                  <>
                    <span className="text-xs font-semibold text-[#0D9488]">基线建立中</span>
                    <span className="mt-0.5 font-mono text-2xl font-bold text-[#073A78] dark:text-white">
                      {score.baselineDays}/7
                    </span>
                    <span className="text-[10px] text-slate-400">已累计天数</span>
                  </>
                ) : (
                  <>
                    <span className="text-[11px] font-medium text-slate-400">综合健康分</span>
                    <AnimatedNumber
                      value={score.finalScore ?? 0}
                      className="font-mono text-4xl font-bold text-[#073A78] dark:text-white"
                    />
                    <span className="text-[10px] font-semibold text-[#0D9488]">
                      {score.finalScore !== null && score.finalScore >= 90
                        ? '稳态优良'
                        : score.finalScore !== null && score.finalScore >= 85
                          ? '稳态良好'
                          : score.finalScore !== null && score.finalScore >= 78
                            ? '轻度负荷'
                            : '建议关注'}
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* 右侧透明评分拆解与快捷动作 */}
            <div className="flex-1 space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold text-[#073A78] dark:text-white">
                  {scenario.label}
                </h2>
              </div>

              {score.isColdStartBuilding ? (
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  新用户前 7 天处于个人生理基线建档期，系统遵循医疗合规规范<strong>不强行打分</strong>，仅记录车端真实信号质控指标并建立个体纵向锚点。
                </p>
              ) : (
                <div
                  className={`rounded-xl border px-3 py-2 text-xs ${
                    isDark
                      ? 'border-[#24324B] bg-[#0E1525]/70 text-slate-300'
                      : 'border-[#E6E3DC] bg-[#F7F6F2] text-slate-700'
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono">
                    <span className="font-semibold text-[#073A78] dark:text-sky-300">
                      核心骨架分 {score.baseSkeletonScore}.0
                    </span>
                    <span className="text-slate-400">|</span>
                    {watchConnected ? (
                      <span className="font-semibold text-[#0D9488]">
                        进阶修正 {score.effectiveWatchDelta >= 0 ? '+' : ''}
                        {score.effectiveWatchDelta.toFixed(1)}
                        {score.residualReasons[0] ? `（${score.residualReasons[0].factor}）` : ''}
                      </span>
                    ) : (
                      <span className="text-slate-500">进阶修正 0.0（纯车端基础模式）</span>
                    )}
                    {watchConnected && watchOfflineDays > 0 && (
                      <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                        断流 {watchOfflineDays} 天 · α={score.alphaConfidence.toFixed(2)}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    个人静息基线 {scenario.user.baselineHR} bpm · 已建档 {scenario.user.baselineDays} 天 · 恢复方向：{score.recoveryLabel}
                  </p>
                </div>
              )}

              <div className={`flex flex-wrap gap-2 pt-1 ${isMobile ? 'justify-center' : ''}`}>
                <button
                  type="button"
                  onClick={() => onNavigate('trip_report')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#073A78] px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#0E4F9E]"
                >
                  <span>查看本次行程报告</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('voice_chat')}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                    isDark
                      ? 'border-[#24324B] bg-[#0E1525] text-slate-200 hover:bg-slate-800'
                      : 'border-[#E6E3DC] bg-white text-[#073A78] hover:border-[#073A78]/50 hover:bg-[#F7F6F2]'
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#0D9488]" />
                  <span>向 HealthCopilot 提问</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* 环境感知主动健康贴士卡（高负荷驾驶时由 Chat Agents 自动暂缓弹出） */}
        <div
          className={`flex flex-col justify-between rounded-2xl border p-4 transition-all ${
            drivingMode === 'high_load'
              ? isDark
                ? 'border-amber-800/60 bg-amber-950/20 text-amber-100'
                : 'border-amber-200 bg-amber-50/70 text-amber-950'
              : cardSurface
          } ${isMobile ? '' : 'col-span-4'}`}
        >
          {drivingMode === 'high_load' ? (
            <div className="flex h-full flex-col justify-between space-y-3">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-bold text-amber-700 dark:text-amber-300">
                    <PauseCircle className="h-4 w-4" />
                    Chat Agents 防打扰抑制中
                  </span>
                  <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:text-amber-200">
                    高负荷工况
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-amber-900/90 dark:text-amber-200/90">
                  识别到高速变道 / 复杂路况等高驾驶负荷场景，已自动<strong>暂缓非紧急环境健康贴士（天气 / 空气质量 / 季节流行病）推送</strong>，待驻车或低负荷巡航后释放。
                </p>
              </div>
              <p className="border-t border-amber-200/70 pt-2 text-[10px] text-amber-700/80 dark:border-amber-800/50 dark:text-amber-300/80">
                已写入右侧「工程透视」Chat Agents 实时调度日志
              </p>
            </div>
          ) : (
            <>
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-bold text-[#073A78] dark:text-sky-300">
                    <CloudSun className="h-4 w-4 text-[#0D9488]" />
                    座舱环境主动贴士
                  </span>
                  <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                    {scenario.aqiText}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div
                    className={`rounded-xl px-2.5 py-2 ${
                      isDark ? 'bg-[#0E1525]/70' : 'bg-[#F7F6F2]'
                    }`}
                  >
                    <div className="text-[10px] text-slate-400">座舱温度</div>
                    <div className="font-mono text-sm font-bold text-[#073A78] dark:text-white">
                      {cabinTempC.toFixed(1)}°C
                    </div>
                  </div>
                  <div
                    className={`rounded-xl px-2.5 py-2 ${
                      isDark ? 'bg-[#0E1525]/70' : 'bg-[#F7F6F2]'
                    }`}
                  >
                    <div className="text-[10px] text-slate-400">外部天气</div>
                    <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      {scenario.outsideWeather}
                    </div>
                  </div>
                </div>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {scenario.weatherTip}
                </p>
              </div>
              <p className="mt-3 border-t border-slate-100 pt-2 text-[10px] text-slate-400 dark:border-[#24324B]">
                遵循 R2 共识：行车中无感采集不弹窗，行程结束后集中推送趋势建议
              </p>
            </>
          )}
        </div>
      </div>

      {/* 收敛后的 2×3 微体检健康模块网格 */}
      <div>
        <div className="mb-2.5 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-[#073A78] dark:text-white">
              微体检收敛健康模块（{score.coverageUnlocked}/{score.coverageTotal} 已激活）
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              无病史默认聚焦高发具象模块不发散；接入腕戴或体检报告后按需解锁专项
            </p>
          </div>
        </div>

        <div className={`grid gap-3.5 ${isMobile ? 'grid-cols-1' : 'grid-cols-2 lg:grid-cols-3'}`}>
          {modules.map((mod) => {
            const Icon = MODULE_ICONS[mod.id];
            const statusStyle =
              !mod.unlocked
                ? 'bg-slate-200/70 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                : mod.status === 'optimal'
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : mod.status === 'attention'
                    ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                    : mod.status === 'building'
                      ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                      : 'bg-[#0D9488]/15 text-[#0D9488]';

            const statusLabel = !mod.unlocked
              ? '未解锁'
              : mod.status === 'optimal'
                ? '向好'
                : mod.status === 'attention'
                  ? '建议关注'
                  : mod.status === 'building'
                    ? '建档 / 降级'
                    : '平稳';

            return (
              <div
                key={mod.id}
                onClick={() => {
                  if (!mod.unlocked) onNavigate('trends_sources');
                }}
                className={`flex flex-col justify-between rounded-2xl border p-4 transition-all duration-300 ${
                  mod.unlocked
                    ? cardSurface
                    : isDark
                      ? 'cursor-pointer border-dashed border-[#24324B] bg-[#0E1525]/60 text-slate-400 hover:border-slate-500'
                      : 'cursor-pointer border-dashed border-[#D8D4CA] bg-[#F3F1EC]/70 text-slate-500 hover:border-[#0D9488]/60'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div
                        className={`rounded-xl p-2 ${
                          mod.unlocked
                            ? 'bg-[#073A78]/8 text-[#073A78] dark:bg-sky-500/15 dark:text-sky-300'
                            : 'bg-slate-200/70 text-slate-400 dark:bg-slate-800'
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <div>
                        <h4 className="text-sm font-bold leading-tight">{mod.title}</h4>
                        <span className="text-[10px] text-slate-400">{mod.tierSource}</span>
                      </div>
                    </div>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${statusStyle}`}>
                      {statusLabel}
                    </span>
                  </div>

                  <div>
                    <div
                      className={`font-mono text-base font-bold ${
                        mod.unlocked
                          ? 'text-[#073A78] dark:text-white'
                          : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {mod.primaryMetric}
                    </div>
                    {mod.secondaryMetric && (
                      <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {mod.secondaryMetric}
                      </div>
                    )}
                  </div>

                  <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {mod.summary}
                  </p>
                </div>

                {(mod.disclaimer || (!mod.unlocked && mod.unlockHint)) && (
                  <div className="mt-3 border-t border-slate-100 pt-2 dark:border-[#24324B]">
                    {!mod.unlocked && mod.unlockHint ? (
                      <span className="flex items-center gap-1 text-[11px] font-medium text-[#0D9488]">
                        <AlertTriangle className="h-3 w-3" />
                        {mod.unlockHint}（点击前往配置 →）
                      </span>
                    ) : (
                      <span className="text-[10px] text-slate-400">{mod.disclaimer}</span>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* RFI 11 大健康模块能力与医学边界矩阵（直击 E21–E44） */}
      <RfiModulesMatrix
        watchConnected={watchConnected}
        hasMedicalHistory={hasMedicalHistory}
        viewport={viewport}
        theme={theme}
      />
    </div>
  );
}
