import { useEffect, useRef } from 'react';
import * as echarts from 'echarts';
import type { EChartsOption } from 'echarts';

interface EChartsBoxProps {
  option: EChartsOption;
  className?: string;
}

/**
 * 封装 ECharts 容器组件：挂载 ResizeObserver，
 * 在车机横屏 / 手机竖屏切换或抽屉展开收起时自动平滑 resize，杜绝图表裁切与文字重叠。
 */
export function EChartsBox({ option, className = 'h-64 w-full' }: EChartsBoxProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const chart = echarts.init(el, undefined, { renderer: 'canvas' });
    chartRef.current = chart;

    const observer = new ResizeObserver(() => {
      if (chartRef.current && !chartRef.current.isDisposed()) {
        chartRef.current.resize();
      }
    });
    observer.observe(el);

    return () => {
      observer.disconnect();
      chart.dispose();
      chartRef.current = null;
    };
  }, []);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || chart.isDisposed()) return;
    chart.setOption(option, { notMerge: true, lazyUpdate: false });
    // 切换视口或数据源后微延迟再校正一次尺寸
    const raf = requestAnimationFrame(() => {
      if (chartRef.current && !chartRef.current.isDisposed()) {
        chartRef.current.resize();
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [option]);

  return <div ref={containerRef} className={className} />;
}
