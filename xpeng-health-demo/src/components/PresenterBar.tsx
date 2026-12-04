import {
  ChevronUp,
  ChevronDown,
  Monitor,
  Smartphone,
  Watch,
  Cpu,
  Sun,
  Moon,
  SlidersHorizontal,
  Sparkles,
  ShieldCheck,
  Car,
  AlertOctagon,
  Gauge,
} from 'lucide-react';
import { SCENARIO_LIST } from '../data/scenarios';
import type {
  DrivingMode,
  LLMConfig,
  ModelTier,
  ScenarioId,
  ThemeMode,
  ViewportMode,
} from '../types/health';

interface PresenterBarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  scenarioId: ScenarioId;
  onSelectScenario: (id: ScenarioId) => void;
  drivingMode: DrivingMode;
  onChangeDrivingMode: (mode: DrivingMode) => void;
  watchConnected: boolean;
  watchAvailable: boolean;
  onToggleWatch: () => void;
  viewport: ViewportMode;
  onChangeViewport: (v: ViewportMode) => void;
  modelTier: ModelTier;
  onChangeModelTier: (m: ModelTier) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  inspectorOpen: boolean;
  onToggleInspector: () => void;
  llmConfig: LLMConfig;
  onOpenLlmSettings: () => void;
}

const DRIVING_MODE_OPTIONS: {
  id: DrivingMode;
  label: string;
  icon: typeof Car;
  activeClass: string;
}[] = [
  {
    id: 'normal_cruise',
    label: '静默巡航',
    icon: Car,
    activeClass: 'bg-[#0D9488] text-white shadow-sm',
  },
  {
    id: 'high_load',
    label: '高负荷抑制',
    icon: Gauge,
    activeClass: 'bg-amber-600 text-white shadow-sm',
  },
  {
    id: 'extreme_hr',
    label: '极端心率预警',
    icon: AlertOctagon,
    activeClass: 'bg-red-600 text-white shadow-sm',
  },
];

export function PresenterBar({
  collapsed,
  onToggleCollapse,
  scenarioId,
  onSelectScenario,
  drivingMode,
  onChangeDrivingMode,
  watchConnected,
  watchAvailable,
  onToggleWatch,
  viewport,
  onChangeViewport,
  modelTier,
  onChangeModelTier,
  theme,
  onToggleTheme,
  inspectorOpen,
  onToggleInspector,
  llmConfig,
  onOpenLlmSettings,
}: PresenterBarProps) {
  const isDark = theme === 'dark';

  // 收起后仅留右上角极简悬浮胶囊，方便纯净投屏与截图
  if (collapsed) {
    return (
      <div className="fixed right-4 top-3 z-40">
        <button
          type="button"
          onClick={onToggleCollapse}
          className={`flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium shadow-lg backdrop-blur-md transition ${
            isDark
              ? 'border-[#24324B] bg-[#162033]/95 text-slate-100 hover:bg-[#1E2B44]'
              : 'border-[#E6E3DC] bg-white/95 text-slate-700 hover:bg-slate-50'
          }`}
        >
          <ShieldCheck className="h-3.5 w-3.5 text-[#0D9488]" />
          <span className="font-semibold text-[#073A78] dark:text-sky-300">展开演示顶栏</span>
          <span className="text-slate-400">·</span>
          <span className="font-mono text-[11px]">{scenarioId}</span>
          <ChevronDown className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  }

  return (
    <header
      className={`sticky top-0 z-30 border-b backdrop-blur-md transition-colors ${
        isDark
          ? 'border-[#24324B] bg-[#0E1525]/95 text-slate-100'
          : 'border-[#E6E3DC] bg-white/95 text-slate-800'
      }`}
    >
      <div className="mx-auto flex max-w-[1680px] flex-col gap-2 px-4 py-2">
        {/* 第一行：品牌双Logo + S1–S4剧本 + 视口/主题/模型/API/透视/收起 */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* 左侧品牌与双 Logo（object-contain + 暗色模式浅白圆角底衬保护） */}
          <div className="flex items-center gap-2.5">
            <div className="flex items-center gap-2 rounded-lg bg-white/95 px-2.5 py-1 shadow-sm ring-1 ring-slate-200/80 dark:ring-slate-700/60">
              <img
                src="./Logo-1.png"
                alt="中国科学院杭州医学研究所"
                className="h-5 w-auto max-w-[105px] object-contain"
              />
              <span className="h-3.5 w-px bg-slate-200" />
              <img
                src="./Logo-2.png"
                alt="人工智能与智慧医疗中心"
                className="h-4 w-auto max-w-[110px] object-contain"
              />
            </div>
            <div className="hidden sm:block">
              <div className="flex items-center gap-1.5">
                <h1
                  className={`text-sm font-bold tracking-tight ${
                    isDark ? 'text-white' : 'text-[#073A78]'
                  }`}
                >
                  健康管家 · HealthCopilot
                </h1>
                <span className="rounded-full bg-[#0D9488]/10 px-2 py-0.5 text-[10px] font-semibold text-[#0D9488]">
                  MVP Demo
                </span>
              </div>
              <p className={`text-[10px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                中国科学院杭州医学研究所 × 小鹏汽车 共研演示
              </p>
            </div>
          </div>

          {/* 中央剧本选择器 */}
          <div
            className={`flex flex-wrap items-center gap-1 rounded-xl p-1 ${
              isDark ? 'bg-[#162033]' : 'bg-[#F3F1EC]'
            }`}
          >
            {SCENARIO_LIST.map((sc) => {
              const active = sc.id === scenarioId;
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => onSelectScenario(sc.id)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-all ${
                    active
                      ? 'bg-[#073A78] text-white shadow-sm'
                      : isDark
                        ? 'text-slate-300 hover:bg-slate-700/70 hover:text-white'
                        : 'text-slate-600 hover:bg-white hover:text-[#073A78]'
                  }`}
                >
                  {sc.shortTitle}
                </button>
              );
            })}
          </div>

          {/* 右侧核心控制按钮 */}
          <div className="flex flex-wrap items-center gap-1.5">
            {/* 视口切换 */}
            <div
              className={`flex items-center rounded-lg border p-0.5 ${
                isDark ? 'border-[#24324B] bg-[#162033]' : 'border-[#E6E3DC] bg-[#F3F1EC]'
              }`}
            >
              <button
                type="button"
                onClick={() => onChangeViewport('car_landscape')}
                className={`flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition ${
                  viewport === 'car_landscape'
                    ? 'bg-white text-[#073A78] shadow-sm dark:bg-slate-700 dark:text-white'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                }`}
              >
                <Monitor className="h-3.5 w-3.5" />
                <span className="hidden xl:inline">车机 16:9</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeViewport('mobile_portrait')}
                className={`flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition ${
                  viewport === 'mobile_portrait'
                    ? 'bg-white text-[#073A78] shadow-sm dark:bg-slate-700 dark:text-white'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                }`}
              >
                <Smartphone className="h-3.5 w-3.5" />
                <span className="hidden xl:inline">手机竖屏</span>
              </button>
            </div>

            {/* 日间 / 夜间座舱双模式一键切换 */}
            <button
              type="button"
              onClick={onToggleTheme}
              title={isDark ? '切换为日间座舱模式（默认，适配会议投影）' : '切换为夜间座舱模式（低眩光深空蓝灰）'}
              className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                isDark
                  ? 'border-[#24324B] bg-[#162033] text-amber-300 hover:bg-[#1E2B44]'
                  : 'border-[#E6E3DC] bg-white text-slate-700 hover:bg-[#F7F6F2]'
              }`}
            >
              {isDark ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5 text-amber-500" />}
              <span>{isDark ? '夜间座舱' : '日间座舱'}</span>
            </button>

            {/* 大模型引擎配置弹窗 */}
            <button
              type="button"
              onClick={onOpenLlmSettings}
              className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                llmConfig.mode === 'api'
                  ? 'border-indigo-500/50 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                  : isDark
                    ? 'border-[#24324B] bg-[#162033] text-slate-200 hover:border-slate-600'
                    : 'border-[#E6E3DC] bg-white text-slate-700 hover:border-[#073A78]/50'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 text-[#0D9488]" />
              <span>{llmConfig.mode === 'api' ? '国产 API' : '内置流式'}</span>
            </button>

            {/* 工程透视开关 */}
            <button
              type="button"
              onClick={onToggleInspector}
              className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                inspectorOpen
                  ? 'border-[#073A78] bg-[#073A78] text-white shadow-sm'
                  : isDark
                    ? 'border-[#24324B] bg-[#162033] text-slate-200 hover:border-slate-500'
                    : 'border-[#073A78]/30 bg-[#073A78]/5 text-[#073A78] hover:bg-[#073A78]/10'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>工程透视</span>
            </button>

            {/* 最右侧：收起演示顶栏按钮 */}
            <button
              type="button"
              onClick={onToggleCollapse}
              title="收起演示顶栏（仅留右上角极简悬浮胶囊，方便纯净投屏与截图）"
              className={`flex items-center gap-1 rounded-lg border px-2 py-1.5 text-xs transition ${
                isDark
                  ? 'border-[#24324B] bg-[#162033] text-slate-300 hover:bg-[#1E2B44]'
                  : 'border-[#E6E3DC] bg-white text-slate-500 hover:bg-[#F7F6F2] hover:text-slate-800'
              }`}
            >
              <ChevronUp className="h-3.5 w-3.5" />
              <span className="hidden 2xl:inline">收起</span>
            </button>
          </div>
        </div>

        {/* 第二行：行车工况模拟（P0 静默巡航 / 高负荷抑制 / SOC 极端心率预警）+ 华为手表实时开关 + 端侧规格 */}
        <div
          className={`flex flex-wrap items-center justify-between gap-2 border-t pt-1.5 text-xs ${
            isDark ? 'border-[#24324B]/80' : 'border-[#E6E3DC]/80'
          }`}
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              行车工况模拟：
            </span>
            <div
              className={`flex flex-wrap items-center gap-1 rounded-lg p-0.5 ${
                isDark ? 'bg-[#162033]' : 'bg-[#F3F1EC]'
              }`}
            >
              {DRIVING_MODE_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = drivingMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeDrivingMode(opt.id)}
                    className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium transition ${
                      active
                        ? opt.activeClass
                        : isDark
                          ? 'text-slate-300 hover:bg-slate-700/70'
                          : 'text-slate-600 hover:bg-white'
                    }`}
                  >
                    <Icon className="h-3 w-3" />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* 华为手表实时融合开关 */}
            <button
              type="button"
              disabled={!watchAvailable}
              onClick={onToggleWatch}
              title={
                watchAvailable
                  ? '实时切换华为手表多源融合，观察双轨一致性评分平滑过渡'
                  : '当前档案不含手表导出数据'
              }
              className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                !watchAvailable
                  ? isDark
                    ? 'cursor-not-allowed border-[#24324B] bg-[#162033]/50 text-slate-600'
                    : 'cursor-not-allowed border-[#E6E3DC] bg-slate-50 text-slate-400'
                  : watchConnected
                    ? 'border-[#0D9488] bg-[#0D9488]/10 text-[#0D9488]'
                    : isDark
                      ? 'border-[#24324B] bg-[#162033] text-slate-300 hover:border-slate-600'
                      : 'border-[#E6E3DC] bg-white text-slate-600 hover:border-[#0D9488]/60'
              }`}
            >
              <Watch className="h-3.5 w-3.5" />
              <span>华为手表融合</span>
              <span
                className={`ml-0.5 inline-flex h-3.5 w-6 items-center rounded-full p-0.5 transition-colors ${
                  watchConnected && watchAvailable ? 'bg-[#0D9488]' : 'bg-slate-300 dark:bg-slate-600'
                }`}
              >
                <span
                  className={`h-2.5 w-2.5 rounded-full bg-white shadow transition-transform ${
                    watchConnected && watchAvailable ? 'translate-x-2.5' : 'translate-x-0'
                  }`}
                />
              </span>
            </button>

            {/* 端侧模型规格切换 */}
            <div
              className={`flex items-center rounded-lg border p-0.5 ${
                isDark ? 'border-[#24324B] bg-[#162033]' : 'border-[#E6E3DC] bg-[#F3F1EC]'
              }`}
            >
              <button
                type="button"
                onClick={() => onChangeModelTier('10B_STANDARD')}
                className={`flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium transition ${
                  modelTier === '10B_STANDARD'
                    ? 'bg-white text-[#073A78] shadow-sm dark:bg-slate-700 dark:text-white'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                }`}
              >
                <Cpu className="h-3 w-3" />
                <span>标配 ≤10B</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeModelTier('30B_PRO')}
                className={`rounded-md px-2 py-0.5 text-[11px] font-medium transition ${
                  modelTier === '30B_PRO'
                    ? 'bg-white text-[#073A78] shadow-sm dark:bg-slate-700 dark:text-white'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                }`}
              >
                拓展 ≤30B
              </button>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
