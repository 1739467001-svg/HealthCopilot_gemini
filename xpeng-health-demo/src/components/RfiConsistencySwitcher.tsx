import { Car, Watch, FileText, Layers, ShieldCheck } from 'lucide-react';
import type { DualTrackScoreBreakdown, ThemeMode, ViewportMode } from '../types/health';

export type RfiComboKey = 'car_only' | 'car_watch' | 'car_medical' | 'car_watch_medical';

interface RfiConsistencySwitcherProps {
  userName: string;
  watchAvailable: boolean;
  watchConnected: boolean;
  hasMedicalHistory: boolean;
  score: DualTrackScoreBreakdown;
  onSelectCombo: (combo: RfiComboKey) => void;
  viewport: ViewportMode;
  theme: ThemeMode;
}

const COMBO_ITEMS: {
  key: RfiComboKey;
  index: string;
  title: string;
  subtitle: string;
  icon: typeof Car;
  needsWatch?: boolean;
}[] = [
  {
    key: 'car_only',
    index: '组合 ①',
    title: '纯车端 OMS',
    subtitle: '基础骨架分锚点 (4/6)',
    icon: Car,
  },
  {
    key: 'car_watch',
    index: '组合 ②',
    title: '车端 + 穿戴',
    subtitle: '受控残差平滑微调 (5/6)',
    icon: Watch,
    needsWatch: true,
  },
  {
    key: 'car_medical',
    index: '组合 ③',
    title: '车端 + 体检',
    subtitle: '激活慢病与指南专项 (5/6)',
    icon: FileText,
  },
  {
    key: 'car_watch_medical',
    index: '组合 ④',
    title: '车端 + 穿戴 + 体检',
    subtitle: '全维融合与高风险透传 (6/6)',
    icon: Layers,
    needsWatch: true,
  },
];

export function RfiConsistencySwitcher({
  userName,
  watchAvailable,
  watchConnected,
  hasMedicalHistory,
  score,
  onSelectCombo,
  viewport,
  theme,
}: RfiConsistencySwitcherProps) {
  const isDark = theme === 'dark';
  const isMobile = viewport === 'mobile_portrait';

  const currentCombo: RfiComboKey =
    watchConnected && hasMedicalHistory
      ? 'car_watch_medical'
      : watchConnected
        ? 'car_watch'
        : hasMedicalHistory
          ? 'car_medical'
          : 'car_only';

  return (
    <section
      className={`rounded-2xl border-2 p-4 transition-all ${
        isDark
          ? 'border-[#0D9488]/40 bg-gradient-to-r from-[#162033] via-[#14253B] to-[#132939] text-slate-100'
          : 'border-[#073A78]/20 bg-gradient-to-r from-white via-[#F5F9FD] to-[#F0FAF8] text-slate-900 shadow-sm'
      }`}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md bg-[#073A78] px-2 py-0.5 text-[10px] font-bold tracking-wide text-white">
            RFI 核心评测 · B46
          </span>
          <h3 className="text-sm font-bold text-[#073A78] dark:text-white">
            同一用户（{userName}）四组合输入一致性实时对照
          </h3>
        </div>

        <span className="inline-flex items-center gap-1 rounded-full bg-[#0D9488]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#0D9488]">
          <ShieldCheck className="h-3.5 w-3.5" />
          {score.isColdStartBuilding
            ? '冷启动建档期 · 跨组合不强行打分'
            : `核心骨架分锚定 ${score.baseSkeletonScore}.0 · 跨组合结论零矛盾`}
        </span>
      </div>

      <div className={`grid gap-2.5 ${isMobile ? 'grid-cols-2' : 'grid-cols-4'}`}>
        {COMBO_ITEMS.map((item) => {
          const Icon = item.icon;
          const disabled = !!item.needsWatch && !watchAvailable;
          const active = currentCombo === item.key;

          return (
            <button
              key={item.key}
              type="button"
              disabled={disabled}
              onClick={() => onSelectCombo(item.key)}
              title={disabled ? '当前档案不含手表导出数据，可切至 S2/S3/S4 体验完整四组合' : `切换至 ${item.title}`}
              className={`group flex flex-col justify-between rounded-xl border p-3 text-left transition-all ${
                disabled
                  ? isDark
                    ? 'cursor-not-allowed border-[#24324B]/60 bg-[#0E1525]/40 text-slate-600'
                    : 'cursor-not-allowed border-slate-200/70 bg-slate-50/70 text-slate-400'
                  : active
                    ? 'border-[#073A78] bg-[#073A78] text-white shadow-md ring-2 ring-[#073A78]/25 dark:border-sky-400 dark:bg-[#0E4F9E]'
                    : isDark
                      ? 'border-[#24324B] bg-[#0E1525]/70 text-slate-200 hover:border-[#0D9488]'
                      : 'border-[#E6E3DC] bg-white/95 text-slate-800 hover:border-[#073A78]/50 hover:shadow-sm'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span
                  className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                    active
                      ? 'bg-white/20 text-white'
                      : isDark
                        ? 'bg-slate-800 text-sky-300'
                        : 'bg-[#073A78]/8 text-[#073A78]'
                  }`}
                >
                  {item.index}
                </span>
                <Icon
                  className={`h-4 w-4 ${
                    active ? 'text-teal-200' : disabled ? 'text-slate-400' : 'text-[#0D9488]'
                  }`}
                />
              </div>

              <div className="mt-2">
                <div className="text-xs font-bold leading-tight">{item.title}</div>
                <div
                  className={`mt-0.5 text-[10px] leading-snug ${
                    active ? 'text-sky-100' : 'text-slate-400'
                  }`}
                >
                  {item.subtitle}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
