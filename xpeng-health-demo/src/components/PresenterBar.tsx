import {
  ChevronUp,
  ChevronDown,
  Monitor,
  Smartphone,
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
  viewport: ViewportMode;
  onChangeViewport: (v: ViewportMode) => void;
  modelTier: ModelTier;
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
    label: '巡航',
    icon: Car,
    activeClass: 'bg-[#0D9488] text-white shadow-sm',
  },
  {
    id: 'high_load',
    label: '高负荷',
    icon: Gauge,
    activeClass: 'bg-amber-600 text-white shadow-sm',
  },
  {
    id: 'extreme_hr',
    label: '极端预警',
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
  viewport,
  onChangeViewport,
  modelTier,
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
          <span className="font-semibold text-[#073A78] dark:text-sky-300">展开演示栏</span>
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
      {/* 极简单行顶栏：视觉清爽克制 */}
      <div className="mx-auto flex max-w-[1680px] flex-wrap items-center justify-between gap-2 px-4 py-2">
        {/* 左侧品牌与双 Logo */}
        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-2 rounded-lg bg-white/95 px-2.5 py-1 shadow-sm ring-1 ring-slate-200/80 dark:ring-slate-700/60">
            <img
              src="./Logo-1.png"
              alt="中国科学院杭州医学研究所"
              className="h-5 w-auto max-w-[100px] object-contain"
            />
            <span className="h-3.5 w-px bg-slate-200" />
            <img
              src="./Logo-2.png"
              alt="人工智能与智慧医疗中心"
              className="h-4 w-auto max-w-[105px] object-contain"
            />
          </div>
          <div className="hidden md:block">
            <h1
              className={`text-sm font-bold tracking-tight ${
                isDark ? 'text-white' : 'text-[#073A78]'
              }`}
            >
              健康管家 · HealthCopilot
            </h1>
            <p className="text-[10px] text-slate-400">中国科学院杭州医学研究所 × 小鹏汽车</p>
          </div>
        </div>

        {/* 中央：S1–S4 剧本 + 行车工况三态 */}
        <div className="flex flex-wrap items-center gap-2">
          <div
            className={`flex items-center gap-1 rounded-xl p-1 ${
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

          <div
            className={`flex items-center gap-0.5 rounded-xl p-1 ${
              isDark ? 'bg-[#162033]' : 'bg-[#F3F1EC]'
            }`}
            title="行车工况模拟：静默巡航 / 高负荷防打扰 / SOC 极端心率预警"
          >
            {DRIVING_MODE_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const active = drivingMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeDrivingMode(opt.id)}
                  className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition ${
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

        {/* 右侧：视口 / 日夜 / 引擎设置 / 工程透视 / 收起 */}
        <div className="flex items-center gap-1.5">
          <div
            className={`flex items-center rounded-lg border p-0.5 ${
              isDark ? 'border-[#24324B] bg-[#162033]' : 'border-[#E6E3DC] bg-[#F3F1EC]'
            }`}
          >
            <button
              type="button"
              onClick={() => onChangeViewport('car_landscape')}
              title="车机 16:9 横屏"
              className={`rounded-md p-1.5 transition ${
                viewport === 'car_landscape'
                  ? 'bg-white text-[#073A78] shadow-sm dark:bg-slate-700 dark:text-white'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
              }`}
            >
              <Monitor className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onChangeViewport('mobile_portrait')}
              title="手机竖屏"
              className={`rounded-md p-1.5 transition ${
                viewport === 'mobile_portrait'
                  ? 'bg-white text-[#073A78] shadow-sm dark:bg-slate-700 dark:text-white'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={onToggleTheme}
            title={isDark ? '切换日间座舱模式' : '切换夜间座舱模式'}
            className={`rounded-lg border p-1.5 transition ${
              isDark
                ? 'border-[#24324B] bg-[#162033] text-amber-300 hover:bg-[#1E2B44]'
                : 'border-[#E6E3DC] bg-white text-slate-600 hover:bg-[#F7F6F2]'
            }`}
          >
            {isDark ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5 text-amber-500" />}
          </button>

          <button
            type="button"
            onClick={onOpenLlmSettings}
            title="配置端侧模型档位（≤10B / ≤30B）与国产大模型 API"
            className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
              llmConfig.mode === 'api'
                ? 'border-indigo-500/50 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                : isDark
                  ? 'border-[#24324B] bg-[#162033] text-slate-200 hover:border-slate-600'
                  : 'border-[#E6E3DC] bg-white text-slate-700 hover:border-[#073A78]/50'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5 text-[#0D9488]" />
            <span>
              {llmConfig.mode === 'api'
                ? '国产 API'
                : modelTier === '10B_STANDARD'
                  ? '≤10B 流式'
                  : '≤30B 流式'}
            </span>
          </button>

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

          <button
            type="button"
            onClick={onToggleCollapse}
            title="收起演示顶栏，进入纯净投屏"
            className={`rounded-lg border p-1.5 transition ${
              isDark
                ? 'border-[#24324B] bg-[#162033] text-slate-300 hover:bg-[#1E2B44]'
                : 'border-[#E6E3DC] bg-white text-slate-500 hover:bg-[#F7F6F2] hover:text-slate-800'
            }`}
          >
            <ChevronUp className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </header>
  );
}
