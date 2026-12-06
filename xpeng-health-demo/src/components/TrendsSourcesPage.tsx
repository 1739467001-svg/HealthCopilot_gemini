import { useMemo, useState } from 'react';
import type { EChartsOption } from 'echarts';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Code2,
  FileText,
  FileUp,
  Loader2,
  MoonStar,
  Radio,
  ShieldCheck,
  Sparkles,
  Watch,
  X,
} from 'lucide-react';
import { EChartsBox } from './EChartsBox';
import { AnimatedNumber } from './AnimatedNumber';
import { RFI_DEVICE_ECOSYSTEM } from '../data/rfiMatrix';
import type {
  DemoScenario,
  DualTrackScoreBreakdown,
  ThemeMode,
  ViewportMode,
} from '../types/health';

interface TrendsSourcesPageProps {
  scenario: DemoScenario;
  score: DualTrackScoreBreakdown;
  watchConnected: boolean;
  watchAvailable: boolean;
  watchOfflineDays: number;
  hasMedicalHistory: boolean;
  onToggleWatch: () => void;
  onChangeOfflineDays: (days: number) => void;
  onImportCheckup: () => void;
  viewport: ViewportMode;
  theme: ThemeMode;
}

type PeriodKey = 'daily' | 'weekly' | 'monthly';

const OFFLINE_OPTIONS = [
  { days: 0, label: '实时在线 (0天)' },
  { days: 3, label: '断流 3 天' },
  { days: 7, label: '断流 7 天' },
  { days: 14, label: '断流 14 天' },
];

const SAMPLE_PARSED_FINDINGS = [
  { item: '诊室血压', value: '142 / 89 mmHg', status: 'high' as const },
  { item: '腹部超声', value: '轻度脂肪肝（肝实质回声细密增强）', status: 'attention' as const },
  { item: '甘油三酯 (TG)', value: '2.15 mmol/L', status: 'high' as const },
  { item: '既往用药', value: '氨氯地平（规律服用降压药）', status: 'normal' as const },
  { item: '常规心电图', value: '窦性心律，未见明显 ST-T 改变', status: 'normal' as const },
];

export function TrendsSourcesPage({
  scenario,
  score,
  watchConnected,
  watchAvailable,
  watchOfflineDays,
  hasMedicalHistory,
  onToggleWatch,
  onChangeOfflineDays,
  onImportCheckup,
  viewport,
  theme,
}: TrendsSourcesPageProps) {
  const isDark = theme === 'dark';
  const isMobile = viewport === 'mobile_portrait';
  const [period, setPeriod] = useState<PeriodKey>('daily');
  const [showWatchJson, setShowWatchJson] = useState(false);
  const [showDeviceMatrix, setShowDeviceMatrix] = useState(false);

  // 体检报告 PDF 模拟解析弹窗状态
  const [modalOpen, setModalOpen] = useState(false);
  const [parseStage, setParseStage] = useState<'idle' | 'parsing' | 'done'>('idle');
  const [selectedFileName, setSelectedFileName] = useState('李先生_2026年度体检报告_脱敏.pdf');

  const cardSurface = isDark
    ? 'border-[#24324B] bg-[#162033] text-slate-100'
    : 'border-[#E6E3DC] bg-white text-slate-900 shadow-sm';

  const trendOption = useMemo<EChartsOption>(() => {
    const dataset = scenario.trends[period];
    const labels = dataset.map((d) => d.label);
    const hrData = dataset.map((d) => d.hr);
    const rmssdData = dataset.map((d) => d.rmssd);
    const baselineData = dataset.map((d) => d.baselineHr);
    const textColor = isDark ? '#94A3B8' : '#64748B';
    const gridLine = isDark ? 'rgba(51, 65, 85, 0.5)' : 'rgba(226, 232, 240, 0.85)';

    return {
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        backgroundColor: isDark ? '#162033' : '#FFFFFF',
        borderColor: isDark ? '#24324B' : '#E6E3DC',
        textStyle: { color: isDark ? '#F1F5F9' : '#0F172A', fontSize: 12 },
      },
      legend: {
        top: 0,
        left: 0,
        textStyle: { color: textColor, fontSize: 11 },
      },
      grid: {
        left: 42,
        right: 42,
        top: 36,
        bottom: 26,
      },
      xAxis: {
        type: 'category',
        data: labels,
        axisLine: { lineStyle: { color: gridLine } },
        axisLabel: { color: textColor, fontSize: 10 },
      },
      yAxis: [
        {
          type: 'value',
          name: 'bpm',
          min: (v) => Math.max(50, Math.floor(v.min - 4)),
          max: (v) => Math.ceil(v.max + 4),
          nameTextStyle: { color: textColor, fontSize: 10 },
          splitLine: { lineStyle: { color: gridLine, type: 'dashed' } },
          axisLabel: { color: textColor, fontSize: 10 },
        },
        {
          type: 'value',
          name: 'PRV (ms)',
          nameTextStyle: { color: textColor, fontSize: 10 },
          splitLine: { show: false },
          axisLabel: { color: textColor, fontSize: 10 },
        },
      ],
      series: [
        {
          name: '静息心率均值',
          type: 'line',
          yAxisIndex: 0,
          data: hrData,
          smooth: 0.3,
          symbolSize: 6,
          lineStyle: { color: '#073A78', width: 2.5 },
          itemStyle: { color: '#073A78' },
        },
        {
          name: '个人心率基线',
          type: 'line',
          yAxisIndex: 0,
          data: baselineData,
          showSymbol: false,
          lineStyle: { color: '#94A3B8', width: 1.5, type: 'dashed' },
          itemStyle: { color: '#94A3B8' },
        },
        {
          name: 'PRV (RMSSD · 个人纵向)',
          type: 'bar',
          yAxisIndex: 1,
          barMaxWidth: 22,
          data: rmssdData,
          itemStyle: {
            color: 'rgba(13, 148, 136, 0.28)',
            borderColor: '#0D9488',
            borderWidth: 1,
            borderRadius: [6, 6, 0, 0],
          },
        },
      ],
    };
  }, [scenario.trends, period, isDark]);

  const circadianOption = useMemo<EChartsOption>(() => {
    const data = scenario.trends.circadian24h;
    const textColor = isDark ? '#94A3B8' : '#64748B';
    const gridLine = isDark ? 'rgba(51, 65, 85, 0.5)' : 'rgba(226, 232, 240, 0.85)';

    return {
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        backgroundColor: isDark ? '#162033' : '#FFFFFF',
        borderColor: isDark ? '#24324B' : '#E6E3DC',
        textStyle: { color: isDark ? '#F1F5F9' : '#0F172A', fontSize: 12 },
      },
      grid: { left: 40, right: 16, top: 26, bottom: 26 },
      xAxis: {
        type: 'category',
        data: data.map((d) => d.hour),
        axisLine: { lineStyle: { color: gridLine } },
        axisLabel: { color: textColor, fontSize: 10 },
      },
      yAxis: {
        type: 'value',
        name: 'bpm',
        min: 50,
        max: 90,
        nameTextStyle: { color: textColor, fontSize: 10 },
        splitLine: { lineStyle: { color: gridLine, type: 'dashed' } },
        axisLabel: { color: textColor, fontSize: 10 },
      },
      series: [
        {
          name: '24h 昼夜心率曲线',
          type: 'line',
          data: data.map((d) => d.hr),
          smooth: 0.4,
          lineStyle: { color: '#0D9488', width: 2.5 },
          itemStyle: { color: '#0D9488' },
          areaStyle: {
            color: {
              type: 'linear',
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: 'rgba(13, 148, 136, 0.25)' },
                { offset: 1, color: 'rgba(13, 148, 136, 0.02)' },
              ],
            },
          },
          markArea: {
            silent: true,
            data: [
              [
                {
                  name: '夜间睡眠恢复窗',
                  xAxis: '00:00',
                  itemStyle: { color: 'rgba(99, 102, 241, 0.09)' },
                  label: { color: '#6366F1', fontSize: 10, position: 'insideTop' },
                },
                { xAxis: '06:00' },
              ],
            ],
          },
        },
      ],
    };
  }, [scenario.trends.circadian24h, isDark]);

  const startMockParse = (fileName: string) => {
    setSelectedFileName(fileName);
    setParseStage('parsing');
    setTimeout(() => {
      setParseStage('done');
    }, 950);
  };

  return (
    <div className="space-y-4">
      {/* 多周期趋势图 */}
      <div className={`rounded-2xl border p-4 ${cardSurface}`}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[#073A78] dark:text-white">
              多周期生理漂移与 PRV 恢复趋势
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              基于个人静息基线纵向比对，追踪日 / 周 / 月恢复曲线
            </p>
          </div>
          <div
            className={`flex items-center rounded-xl p-1 text-xs ${
              isDark ? 'bg-slate-800' : 'bg-slate-100'
            }`}
          >
            {(['daily', 'weekly', 'monthly'] as PeriodKey[]).map((key) => {
              const label = key === 'daily' ? '近 7 日' : key === 'weekly' ? '近 4 周' : '近 4 月';
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setPeriod(key)}
                  className={`rounded-lg px-3 py-1 font-medium transition ${
                    period === key
                      ? 'bg-[#073A78] text-white shadow-sm'
                      : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        <EChartsBox option={trendOption} className={isMobile ? 'h-56 w-full' : 'h-64 w-full'} />
      </div>

      {/* 手表解锁后的 24 小时昼夜节律对比图 */}
      {watchConnected && scenario.user.watchData && (
        <div className={`rounded-2xl border p-4 ${cardSurface}`}>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <MoonStar className="h-4 w-4 text-[#0D9488]" />
              <h3 className="text-sm font-bold text-[#073A78] dark:text-white">
                24 小时昼夜心率节律（华为手表已解锁）
              </h3>
            </div>
            <span className="rounded-full bg-[#0D9488]/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#0D9488]">
              昼夜心率差 {scenario.user.watchData.dayNightHrDiffBpm} bpm · 夜间均睡{' '}
              {scenario.user.watchData.avgSleepHours}h
            </span>
          </div>
          <EChartsBox option={circadianOption} className={isMobile ? 'h-48 w-full' : 'h-52 w-full'} />
        </div>
      )}

      {/* 多源数据接入与解析管理区 */}
      <div className={`grid gap-4 ${isMobile ? 'grid-cols-1' : 'grid-cols-2'}`}>
        {/* 华为手表多源融合 + 断流衰减模拟器 */}
        <div className={`flex flex-col justify-between rounded-2xl border p-4 ${cardSurface}`}>
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="rounded-xl bg-[#0D9488]/10 p-2.5 text-[#0D9488]">
                  <Watch className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#073A78] dark:text-white">
                    安卓可穿戴融合（华为手表）
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {scenario.user.watchData
                      ? scenario.user.watchData.deviceName
                      : '当前 S1 样本无关联腕戴设备'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={!watchAvailable}
                onClick={onToggleWatch}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  !watchAvailable
                    ? 'cursor-not-allowed bg-slate-100 text-slate-400 dark:bg-slate-800'
                    : watchConnected
                      ? 'bg-[#0D9488] text-white shadow-sm hover:bg-[#0B7C72]'
                      : 'border border-[#0D9488] bg-[#0D9488]/10 text-[#0D9488] hover:bg-[#0D9488]/20'
                }`}
              >
                {watchConnected ? '已融合 · 点击断开' : '一键连接融合'}
              </button>
            </div>

            {scenario.user.watchData && (
              <>
                {/* 同车配对偏倚校准状态 */}
                <div
                  className={`flex flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs ${
                    isDark ? 'bg-slate-900/60' : 'bg-slate-50'
                  }`}
                >
                  <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    同车配对偏倚自动校准
                  </span>
                  <span className="font-mono font-semibold text-[#073A78] dark:text-sky-300">
                    Offset = {scenario.user.watchData.watchOffsetBpm} bpm
                  </span>
                </div>

                {/* 断流衰减模拟器（实时调用 alpha(t) = exp(-lambda * t)） */}
                <div
                  className={`rounded-xl border p-3 ${
                    isDark ? 'border-slate-700/80 bg-slate-900/40' : 'border-slate-200/80 bg-slate-50/70'
                  }`}
                >
                  <div className="mb-2 flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-xs font-bold text-[#073A78] dark:text-sky-300">
                      <Radio className="h-3.5 w-3.5 text-[#0D9488]" />
                      断流平滑衰减模拟 α(t) = e^(-0.08t)
                    </span>
                    {!score.isColdStartBuilding && (
                      <span className="font-mono text-xs font-bold text-[#0D9488]">
                        当前评分：
                        <AnimatedNumber value={score.finalScore ?? 0} className="text-sm" />
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                    {OFFLINE_OPTIONS.map((opt) => {
                      const active = watchConnected && watchOfflineDays === opt.days;
                      return (
                        <button
                          key={opt.days}
                          type="button"
                          disabled={!watchConnected}
                          onClick={() => onChangeOfflineDays(opt.days)}
                          className={`rounded-lg px-2 py-1.5 text-[11px] font-medium transition ${
                            !watchConnected
                              ? 'cursor-not-allowed bg-slate-200/50 text-slate-400 dark:bg-slate-800/50'
                              : active
                                ? 'bg-[#073A78] text-white shadow-sm'
                                : isDark
                                  ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                                  : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                    <span>
                      置信度 α = <strong className="text-[#073A78] dark:text-white">{score.alphaConfidence.toFixed(2)}</strong>
                    </span>
                    <span>
                      有效残差 ={' '}
                      <strong className="text-[#0D9488]">
                        {score.effectiveWatchDelta >= 0 ? '+' : ''}
                        {score.effectiveWatchDelta.toFixed(1)} 分
                      </strong>
                    </span>
                  </div>
                  <p className="mt-1 text-[10px] text-slate-400">
                    手表断流后残差权重按指数平滑衰减回落至核心骨架分（{score.baseSkeletonScore ?? '--'}），杜绝分数瞬间弹跳。
                  </p>
                </div>

                {/* 导出字段 JSON 预览 */}
                <div>
                  <button
                    type="button"
                    onClick={() => setShowWatchJson((v) => !v)}
                    className="flex items-center gap-1.5 text-xs font-medium text-[#073A78] hover:underline dark:text-sky-300"
                  >
                    <Code2 className="h-3.5 w-3.5" />
                    <span>{showWatchJson ? '收起手表导出字段结构' : '预览手表导出 JSON 字段'}</span>
                  </button>
                  {showWatchJson && (
                    <pre className="mt-2 max-h-40 overflow-auto rounded-xl bg-slate-900 p-3 font-mono text-[10px] text-emerald-300">
                      {JSON.stringify(scenario.user.watchData, null, 2)}
                    </pre>
                  )}
                </div>
              </>
            )}
          </div>
        </div>

        {/* 体检报告与既往病史导入卡 */}
        <div className={`flex flex-col justify-between rounded-2xl border p-4 ${cardSurface}`}>
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="rounded-xl bg-[#073A78]/10 p-2.5 text-[#073A78] dark:bg-sky-500/15 dark:text-sky-300">
                  <FileText className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#073A78] dark:text-white">
                    体检报告与既往病史档案
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    支持 PDF / 图片端侧结构化解析，动态激活 L3 慢病专项
                  </p>
                </div>
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                  hasMedicalHistory
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                }`}
              >
                {hasMedicalHistory ? 'L3 医学背景已激活' : '未录入病史'}
              </span>
            </div>

            {hasMedicalHistory ? (
              <div className="space-y-2">
                <div className="flex flex-wrap gap-1.5">
                  {(scenario.user.medicalHistory.length > 0
                    ? scenario.user.medicalHistory
                    : ['原发性高血压', '轻度脂肪肝']
                  ).map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full bg-amber-500/15 px-2.5 py-1 text-xs font-semibold text-amber-800 dark:text-amber-300"
                    >
                      病史：{tag}
                    </span>
                  ))}
                  {(scenario.user.medications.length > 0
                    ? scenario.user.medications
                    : ['氨氯地平（降压药）']
                  ).map((med) => (
                    <span
                      key={med}
                      className="rounded-full bg-[#073A78]/10 px-2.5 py-1 text-xs font-semibold text-[#073A78] dark:bg-sky-500/15 dark:text-sky-300"
                    >
                      用药：{med}
                    </span>
                  ))}
                </div>

                <div
                  className={`rounded-xl border p-2.5 text-xs ${
                    isDark ? 'border-slate-700 bg-slate-900/50' : 'border-slate-200 bg-slate-50/80'
                  }`}
                >
                  <div className="mb-1.5 font-semibold text-[#073A78] dark:text-sky-300">
                    已提取体检关键异常项（本地脱敏存储）：
                  </div>
                  <div className="space-y-1">
                    {(scenario.user.checkupReport?.extractedFindings ?? SAMPLE_PARSED_FINDINGS).map(
                      (f) => (
                        <div key={f.item} className="flex items-center justify-between text-[11px]">
                          <span className="text-slate-500 dark:text-slate-400">{f.item}</span>
                          <span
                            className={`font-mono font-semibold ${
                              f.status === 'high'
                                ? 'text-red-600 dark:text-red-400'
                                : f.status === 'attention'
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : 'text-emerald-600 dark:text-emerald-400'
                            }`}
                          >
                            {f.value}
                          </span>
                        </div>
                      )
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div
                className={`rounded-xl border border-dashed p-4 text-center text-xs ${
                  isDark ? 'border-slate-700 bg-slate-900/30 text-slate-400' : 'border-slate-300 bg-slate-50/60 text-slate-500'
                }`}
              >
                当前用户无已导入的体检报告，系统保持 3–4 个基础微体检模块收敛展示。
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setParseStage('idle');
              setModalOpen(true);
            }}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#073A78] px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#0E4F9E]"
          >
            <FileUp className="h-4 w-4" />
            <span>上传体检报告 PDF / 加载脱敏样例解析</span>
          </button>
        </div>
      </div>

      {/* RFI 全品类多源穿戴与家用体检设备接入矩阵（默认折叠，按需展开） */}
      <section className={`rounded-2xl border p-4 ${cardSurface}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-[#073A78] px-2 py-0.5 text-[10px] font-bold text-white">
              RFI 多源生态 · E10–E18
            </span>
            <h3 className="text-sm font-bold text-[#073A78] dark:text-white">
              支持 8 大类穿戴与家用体检设备（已联调 3 类 · 协议可扩展 5 类）
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setShowDeviceMatrix((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
              isDark
                ? 'border-[#24324B] bg-[#0E1525] text-sky-300 hover:bg-slate-800'
                : 'border-[#E6E3DC] bg-[#F7F6F2] text-[#073A78] hover:bg-slate-100'
            }`}
          >
            <span>{showDeviceMatrix ? '收起设备清单' : '展开设备矩阵'}</span>
            {showDeviceMatrix ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
        </div>

        {showDeviceMatrix && (
        <div className={`mt-3.5 grid gap-2.5 ${isMobile ? 'grid-cols-1' : 'grid-cols-2 lg:grid-cols-4'}`}>
          {RFI_DEVICE_ECOSYSTEM.map((dev) => {
            const isDemo = dev.status === 'connected_demo';
            return (
              <div
                key={dev.id}
                className={`flex flex-col justify-between rounded-xl border p-3 text-xs ${
                  isDemo
                    ? isDark
                      ? 'border-[#0D9488]/50 bg-[#0E1525]/80'
                      : 'border-[#0D9488]/40 bg-[#F2FBF9]'
                    : isDark
                      ? 'border-[#24324B] bg-[#0E1525]/50'
                      : 'border-[#E6E3DC] bg-[#FAF9F6]'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-1.5">
                    <span className="font-bold text-[#073A78] dark:text-white">{dev.name}</span>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        isDemo
                          ? 'bg-[#0D9488] text-white'
                          : isDark
                            ? 'bg-slate-800 text-sky-300'
                            : 'bg-[#073A78]/10 text-[#073A78]'
                      }`}
                    >
                      {dev.statusLabel}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[10px] leading-relaxed text-slate-500 dark:text-slate-400">
                    {dev.signals}
                  </p>
                </div>
                <div className="mt-2 border-t border-slate-200/60 pt-1.5 text-[10px] text-slate-400 dark:border-[#24324B]">
                  通道：{dev.protocol}
                </div>
              </div>
            );
          })}
        </div>
        )}
      </section>

      {/* 体检报告 PDF 模拟解析弹窗 */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div
            className={`w-full max-w-lg rounded-2xl border p-5 shadow-2xl ${
              isDark ? 'border-slate-700 bg-[#0F172A] text-slate-100' : 'border-slate-200 bg-white text-slate-900'
            }`}
          >
            <div className="flex items-center justify-between border-b border-slate-200/80 pb-3 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#0D9488]" />
                <h3 className="text-sm font-bold text-[#073A78] dark:text-white">
                  端侧体检报告 PDF 结构化解析
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              {parseStage === 'idle' && (
                <>
                  <label
                    className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition ${
                      isDark
                        ? 'border-slate-700 bg-slate-900/50 hover:border-[#0D9488]'
                        : 'border-slate-300 bg-slate-50 hover:border-[#0D9488]'
                    }`}
                  >
                    <FileUp className="h-8 w-8 text-[#0D9488]" />
                    <span className="mt-2 text-xs font-semibold">
                      点击选择本地体检 PDF / 图片（仅在本地浏览器解析，不上云）
                    </span>
                    <span className="mt-1 text-[11px] text-slate-400">支持 .pdf / .png / .jpg</span>
                    <input
                      type="file"
                      accept=".pdf,image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) startMockParse(file.name);
                      }}
                    />
                  </label>

                  <div className="flex items-center justify-between rounded-xl bg-[#0D9488]/10 p-3">
                    <div className="text-xs">
                      <div className="font-semibold text-[#073A78] dark:text-sky-300">
                        或一键加载内置脱敏体检样例
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        李先生_2026年度体检报告_脱敏.pdf（高血压 + 轻度脂肪肝）
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => startMockParse('李先生_2026年度体检报告_脱敏.pdf')}
                      className="rounded-lg bg-[#0D9488] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0B7C72]"
                    >
                      加载样例
                    </button>
                  </div>
                </>
              )}

              {parseStage === 'parsing' && (
                <div className="flex flex-col items-center justify-center py-10 text-center">
                  <Loader2 className="h-9 w-9 animate-spin text-[#0D9488]" />
                  <p className="mt-3 text-sm font-semibold text-[#073A78] dark:text-white">
                    正在端侧解析：{selectedFileName}
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    OCR 版面抽取 → 医学实体结构化 → VIP Doctor 指南标签对齐...
                  </p>
                </div>
              )}

              {parseStage === 'done' && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 rounded-xl bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    <ShieldCheck className="h-4 w-4" />
                    <span>解析完成（耗时 0.95s · 零云端上传）：已抽取 5 项结构化医学标签</span>
                  </div>

                  <div className="space-y-1.5 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
                    {SAMPLE_PARSED_FINDINGS.map((f) => (
                      <div key={f.item} className="flex items-center justify-between text-xs">
                        <span className="text-slate-500 dark:text-slate-400">{f.item}</span>
                        <span
                          className={`font-mono font-semibold ${
                            f.status === 'high'
                              ? 'text-red-600 dark:text-red-400'
                              : f.status === 'attention'
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {f.value}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setModalOpen(false)}
                      className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                    >
                      取消
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onImportCheckup();
                        setModalOpen(false);
                      }}
                      className="rounded-xl bg-[#073A78] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#0E4F9E]"
                    >
                      确认导入并激活 L3 医学增强模式
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
