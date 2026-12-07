import type { ReactNode } from 'react';
import {
  LayoutDashboard,
  ClipboardCheck,
  FileHeart,
  TrendingUp,
  MessageSquareHeart,
  Lock,
  Thermometer,
  WifiOff,
  Signal,
  BatteryCharging,
  UserCheck,
  AlertOctagon,
  Wind,
  Navigation,
  Volume2,
  CheckCircle2,
  Zap,
  X,
} from 'lucide-react';
import type {
  DrivingMode,
  FaceProfileMode,
  ModelTier,
  NavTab,
  ThemeMode,
  ViewportMode,
} from '../types/health';

export interface SocActionRecord {
  id: 'ac_vent' | 'nav_hospital' | 'calm_voice';
  label: string;
  feedback: string;
}

interface DeviceFrameProps {
  viewport: ViewportMode;
  theme: ThemeMode;
  activeTab: NavTab;
  onChangeTab: (tab: NavTab) => void;
  cabinTempC: number;
  userName: string;
  primaryDriverName: string;
  faceId: string;
  faceProfile: FaceProfileMode;
  onChangeFaceProfile: (mode: FaceProfileMode) => void;
  modelTier: ModelTier;
  drivingMode: DrivingMode;
  executedSocActions: string[];
  onTriggerSocAction: (action: SocActionRecord) => void;
  onDismissExtremeHr: () => void;
  children: ReactNode;
}

const NAV_ITEMS: { id: NavTab; label: string; shortLabel: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: '健康总览', shortLabel: '总览', icon: LayoutDashboard },
  { id: 'rfi_eval', label: 'RFI 专项评测', shortLabel: 'RFI', icon: ClipboardCheck },
  { id: 'trip_report', label: '行程报告', shortLabel: '报告', icon: FileHeart },
  { id: 'trends_sources', label: '趋势与多源', shortLabel: '多源', icon: TrendingUp },
  { id: 'voice_chat', label: '健康问答', shortLabel: '问答', icon: MessageSquareHeart },
];

const SOC_RECOVERY_ACTIONS: (SocActionRecord & { icon: typeof Wind })[] = [
  {
    id: 'ac_vent',
    label: '调低空调至 22°C 并开启通风',
    feedback: '座舱空调已下调至 22.0°C，同步开启外循环新风模式',
    icon: Wind,
  },
  {
    id: 'nav_hospital',
    label: '导航至最近服务区或医院',
    feedback: '已规划最近安全停靠点：前方 2.4km 滨海服务区 / 3.8km 三甲医院急诊',
    icon: Navigation,
  },
  {
    id: 'calm_voice',
    label: '开启安抚语音并播报就医建议',
    feedback: '已启动座舱温和安抚语音：请保持平稳呼吸，就近安全停靠，如伴胸闷头晕请及时就医',
    icon: Volume2,
  },
];

export function DeviceFrame({
  viewport,
  theme,
  activeTab,
  onChangeTab,
  cabinTempC,
  userName,
  primaryDriverName,
  faceId,
  faceProfile,
  onChangeFaceProfile,
  modelTier,
  drivingMode,
  executedSocActions,
  onTriggerSocAction,
  onDismissExtremeHr,
  children,
}: DeviceFrameProps) {
  const isDark = theme === 'dark';

  const handleSocClick = (action: SocActionRecord) => {
    if (action.id === 'calm_voice' && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(
        '检测到您的心率持续偏高，请保持平稳呼吸，建议就近在安全区域停靠休息。如伴随胸闷、头晕或心悸，请及时前往医院就诊。'
      );
      utter.lang = 'zh-CN';
      utter.rate = 1.0;
      window.speechSynthesis.speak(utter);
    }
    onTriggerSocAction(action);
  };

  // SOC 极端心率异常毫秒级预警浮层（不经大模型推理，支持手机竖屏滚动防裁切）
  const socOverlay = drivingMode === 'extreme_hr' && (
    <div className="absolute inset-0 z-30 flex items-start justify-center overflow-y-auto bg-slate-950/75 p-3.5 sm:items-center sm:p-4 backdrop-blur-sm">
      <div
        className={`my-auto w-full max-w-lg rounded-3xl border-2 border-red-500/80 p-4 sm:p-5 shadow-2xl ${
          isDark ? 'bg-[#162033] text-slate-100' : 'bg-white text-slate-900'
        }`}
      >
        {/* 头部脉冲波纹与 SOC 零延迟徽标 */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="relative flex h-12 w-12 shrink-0 items-center justify-center">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500/50" />
              <span className="relative flex h-11 w-11 items-center justify-center rounded-full bg-red-600 text-white shadow-lg">
                <AlertOctagon className="h-6 w-6" />
              </span>
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 rounded-full bg-red-600 px-2.5 py-0.5 text-[10px] font-bold text-white">
                  <Zap className="h-3 w-3" />
                  SOC 快路径 · 零延迟预警（12ms）
                </span>
                <span className="rounded-full bg-red-500/15 px-2 py-0.5 text-[10px] font-semibold text-red-600 dark:text-red-300">
                  未经大模型推理 · 直接触发
                </span>
              </div>
              <h3 className="mt-1 text-base font-bold text-red-700 dark:text-red-300">
                检测到持续心率偏高异常
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onDismissExtremeHr}
            title="解除模拟并返回静默巡航"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 关键异常指标 */}
        <div
          className={`mt-4 grid grid-cols-2 gap-3 rounded-2xl border p-3.5 ${
            isDark
              ? 'border-red-900/60 bg-red-950/30'
              : 'border-red-100 bg-red-50/80'
          }`}
        >
          <div>
            <div className="text-[11px] text-red-700/80 dark:text-red-300/80">实时监测心率</div>
            <div className="mt-0.5 font-mono text-2xl font-extrabold text-red-600 dark:text-red-400">
              128 <span className="text-xs font-semibold">bpm</span>
            </div>
          </div>
          <div>
            <div className="text-[11px] text-red-700/80 dark:text-red-300/80">异常持续时长</div>
            <div className="mt-0.5 font-mono text-2xl font-extrabold text-red-600 dark:text-red-400">
              10:18 <span className="text-xs font-semibold">(&gt;10 分钟)</span>
            </div>
          </div>
        </div>

        <p className="mt-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          为保障行车安全，SOC 快路径已绕过云端与端侧大模型直接弹出本预警。请优先平稳降速并选择以下座舱联动恢复操作（仅作安全预警，不构成临床诊断）：
        </p>

        {/* 3 个可点击座舱联动恢复按钮 */}
        <div className="mt-3.5 space-y-2">
          {SOC_RECOVERY_ACTIONS.map((act) => {
            const Icon = act.icon;
            const done = executedSocActions.includes(act.id);
            return (
              <button
                key={act.id}
                type="button"
                onClick={() => handleSocClick(act)}
                className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left text-xs font-semibold transition ${
                  done
                    ? 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                    : isDark
                      ? 'border-[#24324B] bg-[#0E1525] text-slate-100 hover:border-red-400'
                      : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-red-400 hover:bg-red-50/40'
                }`}
              >
                <span className="flex items-center gap-2">
                  <Icon className={`h-4 w-4 shrink-0 ${done ? 'text-emerald-600' : 'text-red-600'}`} />
                  <span>{act.label}</span>
                </span>
                {done ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] text-white">
                    <CheckCircle2 className="h-3 w-3" />
                    已执行
                  </span>
                ) : (
                  <span className="text-[10px] font-medium text-slate-400">点击联动</span>
                )}
              </button>
            );
          })}
        </div>

        {executedSocActions.length > 0 && (
          <div className="mt-3 rounded-xl bg-emerald-500/10 px-3 py-2 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
            最新座舱联动反馈：
            {
              SOC_RECOVERY_ACTIONS.find(
                (a) => a.id === executedSocActions[executedSocActions.length - 1]
              )?.feedback
            }
            （已同步写入右侧「工程透视」审计日志）
          </div>
        )}

        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={onDismissExtremeHr}
            className="rounded-xl bg-[#073A78] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0E4F9E]"
          >
            解除模拟 · 返回静默巡航
          </button>
        </div>
      </div>
    </div>
  );

  // FACE ID 乘员隔离切换胶囊（主驾周女士 vs 家庭成员张先生）
  const faceIdSwitcher = (
    <div
      className={`flex items-center gap-1 rounded-xl border p-0.5 text-[11px] ${
        isDark ? 'border-[#24324B] bg-[#0E1525]' : 'border-[#E6E3DC] bg-[#F3F1EC]'
      }`}
    >
      <button
        type="button"
        onClick={() => onChangeFaceProfile('primary_driver')}
        className={`flex items-center gap-1 rounded-lg px-2 py-1 font-medium transition ${
          faceProfile === 'primary_driver'
            ? 'bg-[#073A78] text-white shadow-sm'
            : isDark
              ? 'text-slate-300 hover:bg-slate-800'
              : 'text-slate-600 hover:bg-white'
        }`}
      >
        <UserCheck className="h-3 w-3" />
        <span>FACE ID ① 主驾 · {primaryDriverName}</span>
      </button>
      <button
        type="button"
        onClick={() => onChangeFaceProfile('family_member')}
        className={`flex items-center gap-1 rounded-lg px-2 py-1 font-medium transition ${
          faceProfile === 'family_member'
            ? 'bg-[#0D9488] text-white shadow-sm'
            : isDark
              ? 'text-slate-300 hover:bg-slate-800'
              : 'text-slate-600 hover:bg-white'
        }`}
      >
        <Lock className="h-3 w-3" />
        <span>FACE ID ② 家庭成员 · 张先生</span>
      </button>
    </div>
  );

  if (viewport === 'mobile_portrait') {
    return (
      <div className="flex w-full justify-center py-2">
        <div
          className={`relative flex h-[816px] w-[402px] max-w-full flex-col overflow-hidden rounded-[44px] border-[8px] shadow-2xl transition-colors ${
            isDark
              ? 'border-slate-800 bg-[#0E1525] text-slate-100 shadow-black/50'
              : 'border-slate-800 bg-[#F7F6F2] text-slate-900 shadow-slate-300/60'
          }`}
        >
          {socOverlay}

          {/* 手机顶部状态栏 */}
          <div
            className={`flex items-center justify-between px-6 pb-2 pt-3 text-[11px] font-medium ${
              isDark ? 'bg-[#162033] text-slate-300' : 'bg-white text-slate-700'
            }`}
          >
            <span className="font-mono font-semibold">18:52</span>
            <div className="h-4 w-24 rounded-full bg-slate-900" />
            <div className="flex items-center gap-1.5">
              <Signal className="h-3.5 w-3.5" />
              <BatteryCharging className="h-3.5 w-3.5 text-[#0D9488]" />
            </div>
          </div>

          {/* 手机 App 顶栏：XP 车主 APP + HealthCopilot + FACE ID 切换 */}
          <div
            className={`space-y-2 border-b px-4 py-2.5 ${
              isDark ? 'border-[#24324B] bg-[#162033]' : 'border-[#E6E3DC] bg-white'
            }`}
          >
            <div className="flex items-center justify-between">
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-bold text-[#073A78] dark:text-sky-300">
                    XP 车主 APP
                  </span>
                  <span className="rounded bg-[#0D9488]/10 px-1.5 py-0.5 text-[10px] font-semibold text-[#0D9488]">
                    HealthCopilot
                  </span>
                </div>
                <p className="text-[10px] text-slate-400">
                  {userName} · {faceId} · 本地 UFS 隔离档案
                </p>
              </div>
              <div className="flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-300">
                <Lock className="h-2.5 w-2.5" />
                <span>端侧离线</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1 text-[10px]">
              <button
                type="button"
                onClick={() => onChangeFaceProfile('primary_driver')}
                className={`rounded-lg px-2 py-1 font-semibold transition ${
                  faceProfile === 'primary_driver'
                    ? 'bg-[#073A78] text-white'
                    : isDark
                      ? 'bg-[#0E1525] text-slate-300'
                      : 'bg-[#F3F1EC] text-slate-600'
                }`}
              >
                ① 主驾 · {primaryDriverName}
              </button>
              <button
                type="button"
                onClick={() => onChangeFaceProfile('family_member')}
                className={`rounded-lg px-2 py-1 font-semibold transition ${
                  faceProfile === 'family_member'
                    ? 'bg-[#0D9488] text-white'
                    : isDark
                      ? 'bg-[#0E1525] text-slate-300'
                      : 'bg-[#F3F1EC] text-slate-600'
                }`}
              >
                ② 家庭成员 · 张先生
              </button>
            </div>
          </div>

          {/* 手机内容区 */}
          <div className="flex-1 overflow-y-auto px-3.5 py-3.5">{children}</div>

          {/* 手机底部 Tab 栏 */}
          <nav
            className={`grid grid-cols-5 border-t px-2 pb-4 pt-2 ${
              isDark ? 'border-[#24324B] bg-[#162033]' : 'border-[#E6E3DC] bg-white'
            }`}
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onChangeTab(item.id)}
                  className={`flex flex-col items-center gap-1 rounded-xl py-1 text-[11px] font-medium transition ${
                    active
                      ? 'text-[#073A78] dark:text-sky-400'
                      : isDark
                        ? 'text-slate-400 hover:text-slate-200'
                        : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <Icon className={`h-4 w-4 ${active ? 'stroke-[2.4]' : ''}`} />
                  <span>{item.shortLabel}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </div>
    );
  }

  // 默认：车机横屏 16:9 仿真座舱外框（XP 健康 APP）
  return (
    <div className="mx-auto w-full max-w-[1260px]">
      <div
        className={`relative flex min-h-[690px] flex-col overflow-hidden rounded-[28px] border-[6px] shadow-2xl transition-colors ${
          isDark
            ? 'border-slate-800 bg-[#0E1525] text-slate-100 shadow-black/50'
            : 'border-slate-800/90 bg-[#F7F6F2] text-slate-900 shadow-slate-300/60'
        }`}
      >
        {socOverlay}

        {/* 车机顶栏状态条 */}
        <div
          className={`flex flex-wrap items-center justify-between gap-2 border-b px-5 py-2.5 text-xs ${
            isDark
              ? 'border-[#24324B] bg-[#162033] text-slate-300'
              : 'border-[#E6E3DC] bg-white text-slate-600'
          }`}
        >
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-[#073A78] text-[11px] font-bold text-white">
                XP
              </span>
              <span className="font-bold text-[#073A78] dark:text-white">XP 健康 APP</span>
              <span className="text-slate-300 dark:text-slate-600">|</span>
              <span className="rounded-md bg-[#0D9488]/10 px-2 py-0.5 text-[11px] font-semibold text-[#0D9488]">
                HealthCopilot 端侧医疗引擎
              </span>
            </div>
            {faceIdSwitcher}
          </div>

          <div className="flex items-center gap-3.5 text-[11px]">
            <span className="flex items-center gap-1">
              <Thermometer className="h-3.5 w-3.5 text-[#0D9488]" />
              座舱 {cabinTempC.toFixed(1)}°C
            </span>
            <span className="flex items-center gap-1">
              <WifiOff className="h-3.5 w-3.5 text-[#073A78] dark:text-sky-400" />
              {modelTier === '10B_STANDARD' ? '≤10B 端侧离线' : '≤30B 拓展离线'}
            </span>
            <span className="flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 font-medium text-emerald-700 dark:text-emerald-300">
              <Lock className="h-3 w-3" />
              {userName}（UFS 隔离）
            </span>
          </div>
        </div>

        {/* 车机主体：左侧导航栏 + 中央内容区 */}
        <div className="flex flex-1 overflow-hidden">
          <aside
            className={`flex w-44 shrink-0 flex-col justify-between border-r p-3 ${
              isDark ? 'border-[#24324B] bg-[#162033]/85' : 'border-[#E6E3DC] bg-white/95'
            }`}
          >
            <nav className="space-y-1.5">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onChangeTab(item.id)}
                    className={`flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-sm font-medium transition-all ${
                      active
                        ? 'bg-[#073A78] text-white shadow-sm'
                        : isDark
                          ? 'text-slate-300 hover:bg-slate-800 hover:text-white'
                          : 'text-slate-600 hover:bg-[#F3F1EC] hover:text-[#073A78]'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>

            {/* 左侧栏底部双 Logo 联合署名（暗色模式自动白底圆角保护） */}
            <div
              className={`mt-4 rounded-xl border p-2.5 ${
                isDark
                  ? 'border-[#24324B] bg-[#0E1525]/80'
                  : 'border-[#E6E3DC] bg-[#F7F6F2]'
              }`}
            >
              <div className="rounded-lg bg-white/95 p-1.5 shadow-sm">
                <img
                  src="./Logo-2.png"
                  alt="人工智能与智慧医疗中心"
                  className="mx-auto h-5 w-auto max-w-full object-contain"
                />
              </div>
              <p className="mt-1.5 text-center text-[10px] leading-relaxed text-slate-400">
                行车全程无感监测
                <br />
                仅作健康趋势参考
              </p>
            </div>
          </aside>

          {/* 中央核心内容区 */}
          <main className="flex-1 overflow-y-auto p-5">{children}</main>
        </div>
      </div>
    </div>
  );
}
