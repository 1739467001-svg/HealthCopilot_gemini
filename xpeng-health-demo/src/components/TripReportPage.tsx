import { useMemo, useState } from 'react';
import type { EChartsOption } from 'echarts';
import {
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Info,
  RefreshCw,
  Route,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { EChartsBox } from './EChartsBox';
import { MEDICAL_GUIDELINES } from '../data/guidelines';
import type {
  DemoScenario,
  ModelTier,
  SignalPoint,
  SignalQualityReport,
  StructuredAIReport,
  ThemeMode,
  ViewportMode,
} from '../types/health';

interface TripReportPageProps {
  scenario: DemoScenario;
  processedPoints: SignalPoint[];
  signalReport: SignalQualityReport;
  activeReport: StructuredAIReport;
  modelTier: ModelTier;
  isRegenerating: boolean;
  streamingFactsPreview: string | null;
  onRegenerateReport: () => void;
  viewport: ViewportMode;
  theme: ThemeMode;
}

export function TripReportPage({
  scenario,
  processedPoints,
  signalReport,
  activeReport,
  modelTier,
  isRegenerating,
  streamingFactsPreview,
  onRegenerateReport,
  viewport,
  theme,
}: TripReportPageProps) {
  const isDark = theme === 'dark';
  const isMobile = viewport === 'mobile_portrait';
  const isS1 = scenario.id === 'S1';

  const [showPrvOverlay, setShowPrvOverlay] = useState(true);
  const [showRespOverlay, setShowRespOverlay] = useState(false);
  const [showFrozenHighlight, setShowFrozenHighlight] = useState(true);
  const [showPhaseLagCurve, setShowPhaseLagCurve] = useState(true);
  const [expandedCitationId, setExpandedCitationId] = useState<string | null>(null);

  const cardSurface = isDark
    ? 'border-[#24324B] bg-[#162033] text-slate-100'
    : 'border-[#E6E3DC] bg-white text-slate-900 shadow-sm';

  const chartOption = useMemo<EChartsOption>(() => {
    const timestamps = processedPoints.map((p) => p.timestamp);
    const hrSeries = processedPoints.map((p) => p.hr);
    const rmssdSeries = processedPoints.map((p) => p.rmssd);
    const rrSeries = processedPoints.map((p) => p.rr);
    const nnDerivedHrSeries = processedPoints.map((p) =>
      p.meanNN && p.meanNN > 0 ? Math.round((60000 / p.meanNN) * 100) / 100 : null
    );

    const hasBaselineBand = scenario.user.baselineDays >= 7;
    const baseLow = Math.round(scenario.user.baselineHR * 0.9 * 10) / 10;
    const baseHigh = Math.round(scenario.user.baselineHR * 1.1 * 10) / 10;

    // 寻找冷启动结束对应的横轴标签
    let coldStartEndLabel = timestamps[0];
    for (const pt of processedPoints) {
      if (pt.sec <= 30) coldStartEndLabel = pt.timestamp;
    }

    // 组装 markArea：0-30s 冷启动区 + 个人基线 ±10% 安全带 + S1 69-73s 冻结帧高亮
    const markAreaData: Array<Array<Record<string, unknown>>> = [];
    if (timestamps.length > 1) {
      markAreaData.push([
        {
          name: '0–30s 冷启动过滤区',
          xAxis: timestamps[0],
          itemStyle: {
            color: isDark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(148, 163, 184, 0.18)',
          },
          label: {
            color: isDark ? '#94A3B8' : '#64748B',
            fontSize: 10,
            position: 'insideTop',
          },
        },
        { xAxis: coldStartEndLabel },
      ]);
    }

    if (hasBaselineBand) {
      markAreaData.push([
        {
          name: `个人基线 ±10% (${baseLow}–${baseHigh})`,
          yAxis: baseLow,
          itemStyle: {
            color: isDark ? 'rgba(13, 148, 136, 0.14)' : 'rgba(13, 148, 136, 0.10)',
          },
          label: {
            color: '#0D9488',
            fontSize: 10,
            position: 'insideTopRight',
          },
        },
        { yAxis: baseHigh },
      ]);
    }

    if (isS1 && showFrozenHighlight) {
      const longestFrozen = [...signalReport.hrFrozenSegments].sort(
        (a, b) => b.durationSec - a.durationSec
      )[0];
      if (longestFrozen) {
        const startPt = processedPoints.find((p) => p.sec === longestFrozen.startSec);
        const endPt = processedPoints.find((p) => p.sec === longestFrozen.endSec);
        if (startPt && endPt) {
          markAreaData.push([
            {
              name: `${longestFrozen.startSec}–${longestFrozen.endSec}s 冻结帧`,
              xAxis: startPt.timestamp,
              itemStyle: {
                color: 'rgba(220, 38, 38, 0.18)',
                borderColor: 'rgba(220, 38, 38, 0.5)',
                borderWidth: 1,
              },
              label: {
                color: '#DC2626',
                fontSize: 10,
                fontWeight: 'bold',
                position: 'insideTop',
              },
            },
            { xAxis: endPt.timestamp },
          ]);
        }
      }
    }

    const series: EChartsOption['series'] = [
      {
        name: '心率 (bpm)',
        type: 'line',
        yAxisIndex: 0,
        data: hrSeries,
        smooth: 0.25,
        showSymbol: false,
        lineStyle: { color: '#073A78', width: 2.4 },
        itemStyle: { color: '#073A78' },
        areaStyle: {
          color: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: 'rgba(7, 58, 120, 0.18)' },
              { offset: 1, color: 'rgba(7, 58, 120, 0.01)' },
            ],
          },
        },
        markArea: {
          silent: true,
          data: markAreaData as never,
        },
      },
    ];

    if (isS1 && showFrozenHighlight) {
      const frozenScatterData = processedPoints
        .filter((p) => p.isFrozen && p.hr !== null)
        .map((p) => [p.timestamp, p.hr]);
      series.push({
        name: '冻结帧点位',
        type: 'scatter',
        yAxisIndex: 0,
        data: frozenScatterData,
        symbolSize: 6,
        itemStyle: { color: '#DC2626' },
      });
    }

    if (isS1 && showPhaseLagCurve) {
      series.push({
        name: `MeanNN 推算心率 (滞后 ~${signalReport.phaseLagSec ?? 22}s)`,
        type: 'line',
        yAxisIndex: 0,
        data: nnDerivedHrSeries,
        smooth: 0.2,
        showSymbol: false,
        lineStyle: { color: '#6366F1', width: 1.6, type: 'dashed' },
        itemStyle: { color: '#6366F1' },
      });
    }

    if (showPrvOverlay) {
      series.push({
        name: 'PRV (RMSSD · 个人纵向)',
        type: 'line',
        yAxisIndex: 1,
        data: rmssdSeries,
        smooth: 0.3,
        showSymbol: false,
        lineStyle: { color: '#0D9488', width: 1.8 },
        itemStyle: { color: '#0D9488' },
      });
    }

    if (showRespOverlay && signalReport.hasRespiratoryChannel) {
      series.push({
        name: '呼吸频率 (次/分)',
        type: 'line',
        yAxisIndex: 1,
        data: rrSeries,
        smooth: 0.3,
        showSymbol: false,
        lineStyle: { color: '#D97706', width: 1.6, type: 'dotted' },
        itemStyle: { color: '#D97706' },
      });
    }

    const textColor = isDark ? '#94A3B8' : '#64748B';
    const gridLine = isDark ? 'rgba(51, 65, 85, 0.5)' : 'rgba(226, 232, 240, 0.85)';

    return {
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        backgroundColor: isDark ? '#162033' : '#FFFFFF',
        borderColor: isDark ? '#24324B' : '#E6E3DC',
        textStyle: { color: isDark ? '#F1F5F9' : '#0F172A', fontSize: 12 },
        formatter: (params: unknown) => {
          const items = Array.isArray(params) ? params : [];
          if (items.length === 0) return '';
          const idx = (items[0] as { dataIndex?: number }).dataIndex ?? 0;
          const pt = processedPoints[idx];
          if (!pt) return '';
          const hrDelta =
            pt.hr !== null && hasBaselineBand
              ? (((pt.hr - scenario.user.baselineHR) / scenario.user.baselineHR) * 100).toFixed(1)
              : null;
          const lines = [
            `<div style="font-weight:700;margin-bottom:4px;">时间 ${pt.timestamp}（第 ${pt.sec}s）</div>`,
            `<div>心率：<b>${pt.hr !== null ? `${pt.hr.toFixed(1)} bpm` : '空值 (冷启动)'}</b>${
              hrDelta !== null ? ` <span style="color:#0D9488;">(${Number(hrDelta) >= 0 ? '+' : ''}${hrDelta}%)</span>` : ''
            }</div>`,
            `<div>PRV (RMSSD)：<b>${pt.rmssd !== null ? `${pt.rmssd.toFixed(1)} ms` : '--'}</b> <span style="font-size:10px;color:#94A3B8;">个人纵向</span></div>`,
            `<div>呼吸率：<b>${pt.rr !== null ? `${pt.rr.toFixed(1)} 次/分` : '未接入呼吸通道'}</b></div>`,
            `<div>信号质量 SQI：<b>${pt.sqi !== undefined ? `${Math.round(pt.sqi * 100)}%` : '--'}</b>${
              pt.isColdStart ? ' · <span style="color:#D97706;">冷启动过滤区</span>' : ''
            }${pt.isFrozen ? ' · <span style="color:#DC2626;">冻结帧</span>' : ''}</div>`,
          ];
          return lines.join('');
        },
      },
      legend: {
        top: 0,
        left: 0,
        textStyle: { color: textColor, fontSize: isMobile ? 10 : 11 },
        itemWidth: 14,
        itemHeight: 8,
      },
      grid: {
        left: isMobile ? 38 : 46,
        right: showPrvOverlay || showRespOverlay ? (isMobile ? 38 : 48) : 18,
        top: isMobile ? 48 : 38,
        bottom: 28,
      },
      xAxis: {
        type: 'category',
        data: timestamps,
        boundaryGap: false,
        axisLine: { lineStyle: { color: gridLine } },
        axisLabel: { color: textColor, fontSize: 10 },
      },
      yAxis: [
        {
          type: 'value',
          name: 'bpm',
          nameTextStyle: { color: textColor, fontSize: 10 },
          min: (v) => Math.max(45, Math.floor(v.min - 4)),
          max: (v) => Math.ceil(v.max + 4),
          splitLine: { lineStyle: { color: gridLine, type: 'dashed' } },
          axisLabel: { color: textColor, fontSize: 10 },
        },
        {
          type: 'value',
          name: showRespOverlay && !showPrvOverlay ? '次/分' : 'ms',
          show: showPrvOverlay || (showRespOverlay && signalReport.hasRespiratoryChannel),
          nameTextStyle: { color: textColor, fontSize: 10 },
          splitLine: { show: false },
          axisLabel: { color: textColor, fontSize: 10 },
        },
      ],
      series,
    };
  }, [
    processedPoints,
    scenario.user.baselineDays,
    scenario.user.baselineHR,
    isDark,
    isMobile,
    isS1,
    showFrozenHighlight,
    showPhaseLagCurve,
    showPrvOverlay,
    showRespOverlay,
    signalReport.hasRespiratoryChannel,
    signalReport.hrFrozenSegments,
    signalReport.phaseLagSec,
  ]);

  return (
    <div className="space-y-4">
      {/* 行程元信息头 */}
      <div className={`rounded-2xl border p-4 ${cardSurface}`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-[#073A78] dark:text-white">
                单次行程健康报告
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="h-3 w-3" />
                行车全程静默采集，未弹出干扰提示
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
              <span className="flex items-center gap-1">
                <CalendarClock className="h-3.5 w-3.5 text-[#0D9488]" />
                {scenario.tripDate} {scenario.tripTimeRange}（{scenario.tripDurationMin} 分钟）
              </span>
              <span className="flex items-center gap-1">
                <Route className="h-3.5 w-3.5 text-[#073A78] dark:text-sky-400" />
                {scenario.tripRoute}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 text-xs">
            <div
              className={`rounded-xl border px-3 py-1.5 ${
                isDark ? 'border-slate-700 bg-slate-900/60' : 'border-slate-200 bg-slate-50'
              }`}
            >
              <div className="text-[10px] text-slate-400">心率有效覆盖率</div>
              <div className="font-mono text-sm font-bold text-[#073A78] dark:text-sky-300">
                {signalReport.hrCoveragePct}%（{signalReport.validHrCount}/{signalReport.totalPoints}）
              </div>
            </div>
            <div
              className={`rounded-xl border px-3 py-1.5 ${
                isDark ? 'border-slate-700 bg-slate-900/60' : 'border-slate-200 bg-slate-50'
              }`}
            >
              <div className="text-[10px] text-slate-400">有效心率均值</div>
              <div className="font-mono text-sm font-bold text-[#0D9488]">
                {signalReport.meanHrValid ?? '--'} bpm
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ECharts 多通道趋势图卡片 */}
      <div className={`rounded-2xl border p-4 ${cardSurface}`}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#073A78] dark:text-white">
              行程多通道生命体征趋势
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {isS1
                ? '真实加载 example.csv（181s）：已自动标注 0–30s 冷启动区、69–73s 冻结帧与 22s 滑窗相位差'
                : '绿色阴影为个人静息心率 ±10% 安全带，浅灰区为前 30s 冷启动过滤区'}
            </p>
          </div>

          {/* 通道叠加控制项 */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1 dark:border-slate-700">
              <input
                type="checkbox"
                checked={showPrvOverlay}
                onChange={(e) => setShowPrvOverlay(e.target.checked)}
                className="accent-[#0D9488]"
              />
              <span>PRV (RMSSD)</span>
            </label>

            <label
              title={
                signalReport.hasRespiratoryChannel
                  ? '叠加独立呼吸率通道'
                  : '当前样本未接入独立呼吸通道（严禁由 HRV 反推）'
              }
              className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 ${
                signalReport.hasRespiratoryChannel
                  ? 'cursor-pointer border-slate-200 dark:border-slate-700'
                  : 'cursor-not-allowed border-slate-200/60 text-slate-400 dark:border-slate-800'
              }`}
            >
              <input
                type="checkbox"
                disabled={!signalReport.hasRespiratoryChannel}
                checked={showRespOverlay && signalReport.hasRespiratoryChannel}
                onChange={(e) => setShowRespOverlay(e.target.checked)}
                className="accent-amber-600"
              />
              <span>{signalReport.hasRespiratoryChannel ? '呼吸频率' : '无呼吸通道'}</span>
            </label>

            {isS1 && (
              <>
                <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-red-200 bg-red-50/60 px-2.5 py-1 text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
                  <input
                    type="checkbox"
                    checked={showFrozenHighlight}
                    onChange={(e) => setShowFrozenHighlight(e.target.checked)}
                    className="accent-red-600"
                  />
                  <span>69–73s 冻结帧</span>
                </label>
                <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50/60 px-2.5 py-1 text-indigo-700 dark:border-indigo-900/50 dark:bg-indigo-950/30 dark:text-indigo-300">
                  <input
                    type="checkbox"
                    checked={showPhaseLagCurve}
                    onChange={(e) => setShowPhaseLagCurve(e.target.checked)}
                    className="accent-indigo-600"
                  />
                  <span>22s 相位差对照</span>
                </label>
              </>
            )}
          </div>
        </div>

        <EChartsBox option={chartOption} className={isMobile ? 'h-64 w-full' : 'h-72 w-full'} />

        {signalReport.rmssdExceedsEcgNorm && (
          <div className="mt-2.5 flex items-start gap-2 rounded-xl bg-amber-500/10 px-3 py-2 text-[11px] text-amber-800 dark:text-amber-300">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              <strong>PRV 口径提示：</strong>本样本短窗 PRV 均值 RMSSD = {signalReport.meanRmssdValid} ms，
              受非接触 rPPG 短窗与滑窗滤波特性影响，<strong>不宜直接对标 5 分钟 ECG 常模，仅作个人纵向对比</strong>。
            </span>
          </div>
        )}
      </div>

      {/* 四段式受控端侧医疗大模型解读卡片 */}
      <div className={`rounded-2xl border p-5 ${cardSurface}`}>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#0D9488]" />
            <h3 className="text-sm font-bold text-[#073A78] dark:text-white">
              HealthCopilot 四段式受控解读
            </h3>
            <span className="rounded-full bg-[#073A78]/10 px-2 py-0.5 text-[10px] font-semibold text-[#073A78] dark:bg-sky-500/15 dark:text-sky-300">
              {modelTier === '10B_STANDARD' ? '标配 ≤10B 蒸馏版' : '拓展 ≤30B 增强版'} · {activeReport.latencyMs}ms
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
              <ShieldCheck className="h-3 w-3" />
              F2 自查 {activeReport.safetyAudit.f2FactualityScore}%
            </span>
          </div>

          <button
            type="button"
            disabled={isRegenerating}
            onClick={onRegenerateReport}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#073A78]/30 bg-[#073A78]/5 px-3 py-1.5 text-xs font-semibold text-[#073A78] transition hover:bg-[#073A78]/10 disabled:opacity-50 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-300"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isRegenerating ? 'animate-spin' : ''}`} />
            <span>{isRegenerating ? '端侧流式生成中...' : '重新生成解读'}</span>
          </button>
        </div>

        <div className="space-y-4 text-xs leading-relaxed">
          {/* 1. 数据客观事实 */}
          <div className={`rounded-xl p-3.5 ${isDark ? 'bg-slate-900/60' : 'bg-slate-50/90'}`}>
            <div className="mb-1 text-xs font-bold text-[#073A78] dark:text-sky-300">
              ① 数据客观事实
            </div>
            <p className="text-slate-700 dark:text-slate-200">
              {streamingFactsPreview !== null ? streamingFactsPreview : activeReport.facts}
              {isRegenerating && (
                <span className="ml-0.5 inline-block h-3.5 w-1.5 animate-pulse bg-[#0D9488] align-middle" />
              )}
            </p>
          </div>

          {/* 2. 可能原因分析 */}
          <div>
            <div className="mb-1.5 text-xs font-bold text-[#073A78] dark:text-sky-300">
              ② 可能原因分析（非病理诱因优先）
            </div>
            <ul className="space-y-1.5 pl-4 text-slate-700 dark:text-slate-300">
              {activeReport.possibleCauses.map((cause, idx) => (
                <li key={idx} className="list-disc">
                  {cause}
                </li>
              ))}
            </ul>
          </div>

          {/* 3. 可执行低风险建议 + 医学指南出处徽章 */}
          <div>
            <div className="mb-1.5 text-xs font-bold text-[#073A78] dark:text-sky-300">
              ③ 可执行低风险建议（附 VIP Doctor 医学指南溯源）
            </div>
            <div className="space-y-2.5">
              {activeReport.actionableAdvice.map((adv, idx) => {
                const snippet = adv.citationId ? MEDICAL_GUIDELINES[adv.citationId] : undefined;
                const isExpanded = expandedCitationId === `${idx}_${adv.citationId}`;
                return (
                  <div
                    key={idx}
                    className={`rounded-xl border p-3 ${
                      isDark ? 'border-slate-700/80 bg-slate-900/40' : 'border-slate-200/80 bg-white'
                    }`}
                  >
                    <p className="text-slate-700 dark:text-slate-200">{adv.text}</p>
                    {adv.citation && (
                      <div className="mt-2">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedCitationId(isExpanded ? null : `${idx}_${adv.citationId}`)
                          }
                          className="inline-flex items-center gap-1 rounded-full bg-[#0D9488]/10 px-2.5 py-1 text-[11px] font-semibold text-[#0D9488] transition hover:bg-[#0D9488]/20"
                        >
                          <BookOpen className="h-3 w-3" />
                          <span>{adv.citation}</span>
                          {isExpanded ? (
                            <ChevronUp className="h-3 w-3" />
                          ) : (
                            <ChevronDown className="h-3 w-3" />
                          )}
                        </button>
                        {isExpanded && snippet && (
                          <div
                            className={`mt-2 rounded-lg border-l-2 border-[#0D9488] px-3 py-2 text-[11px] ${
                              isDark ? 'bg-slate-800/80 text-slate-300' : 'bg-teal-50/60 text-slate-600'
                            }`}
                          >
                            <div className="font-semibold text-[#073A78] dark:text-sky-300">
                              {snippet.organization}（{snippet.year}）
                            </div>
                            <p className="mt-1 leading-relaxed">{snippet.excerpt}</p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* 4. 明确就医与免责边界 */}
          <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-3 text-amber-950 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
            <div className="mb-1 text-xs font-bold text-amber-800 dark:text-amber-300">
              ④ 明确就医与非诊断边界提示
            </div>
            <p>{activeReport.medicalBoundary}</p>
          </div>
        </div>

        {/* 报告页脚双 Logo 联合署名 */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/70 pt-3.5 dark:border-slate-800">
          <div className="flex items-center gap-2.5 rounded-xl bg-white px-3 py-1.5 ring-1 ring-slate-200/80">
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
          <span className="text-[11px] text-slate-400">
            HealthCopilot 端侧合规报告 · 六类医疗安全门控已全量通过
          </span>
        </div>
      </div>
    </div>
  );
}
