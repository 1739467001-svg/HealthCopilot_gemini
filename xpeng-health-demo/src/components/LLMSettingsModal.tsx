import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  ShieldCheck,
  Sparkles,
  Trash2,
  Wifi,
  X,
  AlertCircle,
} from 'lucide-react';
import {
  clearStoredApiKey,
  LLM_PROVIDER_PRESETS,
  saveLLMConfig,
  testLLMConnection,
} from '../services/llmService';
import type { LLMConfig, LLMProviderPreset, ModelTier, ThemeMode } from '../types/health';

interface LLMSettingsModalProps {
  open: boolean;
  config: LLMConfig;
  modelTier: ModelTier;
  onChangeModelTier: (tier: ModelTier) => void;
  theme: ThemeMode;
  onClose: () => void;
  onSave: (next: LLMConfig) => void;
}

export function LLMSettingsModal({
  open,
  config,
  modelTier,
  onChangeModelTier,
  theme,
  onClose,
  onSave,
}: LLMSettingsModalProps) {
  const [draft, setDraft] = useState<LLMConfig>(config);
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  useEffect(() => {
    if (open) {
      setDraft(config);
      setTestResult(null);
    }
  }, [open, config]);

  if (!open) return null;

  const isDark = theme === 'dark';

  const applyPreset = (provider: LLMProviderPreset) => {
    const preset = LLM_PROVIDER_PRESETS[provider];
    setDraft((prev) => ({
      ...prev,
      provider,
      baseUrl: preset.baseUrl,
      modelName: preset.defaultModel,
    }));
    setTestResult(null);
  };

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    const res = await testLLMConnection(draft);
    setTestResult({ ok: res.ok, message: res.message });
    setTesting(false);
  };

  const handleClearKey = () => {
    const cleared = clearStoredApiKey(draft);
    setDraft(cleared);
    onSave(cleared);
    setTestResult({ ok: true, message: '已清除浏览器本地保存的 API Key' });
  };

  const handleConfirm = () => {
    saveLLMConfig(draft);
    onSave(draft);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
      <div
        className={`w-full max-w-xl rounded-2xl border p-5 shadow-2xl ${
          isDark
            ? 'border-slate-700 bg-[#0F172A] text-slate-100'
            : 'border-slate-200 bg-white text-slate-900'
        }`}
      >
        {/* 顶栏 */}
        <div className="flex items-center justify-between border-b border-slate-200/80 pb-3 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#0D9488]" />
            <h3 className="text-sm font-bold text-[#073A78] dark:text-white">
              HealthCopilot 推理引擎与国产大模型 API 设置
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-4 text-xs">
          {/* 端侧模型规格档位 */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 px-3 py-2 dark:border-slate-700">
            <span className="font-semibold text-slate-600 dark:text-slate-300">端侧模型规格档位</span>
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => onChangeModelTier('10B_STANDARD')}
                className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                  modelTier === '10B_STANDARD'
                    ? 'bg-[#073A78] text-white shadow-sm'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                }`}
              >
                标配 ≤10B（XCCP2.0）
              </button>
              <button
                type="button"
                onClick={() => onChangeModelTier('30B_PRO')}
                className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                  modelTier === '30B_PRO'
                    ? 'bg-[#073A78] text-white shadow-sm'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                }`}
              >
                拓展 ≤30B
              </button>
            </div>
          </div>

          {/* 模式切换 */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setDraft((p) => ({ ...p, mode: 'fallback' }))}
              className={`rounded-xl border p-3 text-left transition ${
                draft.mode === 'fallback'
                  ? 'border-[#073A78] bg-[#073A78]/5 ring-1 ring-[#073A78] dark:bg-sky-500/10'
                  : isDark
                    ? 'border-slate-700 bg-slate-900/50 hover:border-slate-600'
                    : 'border-slate-200 bg-slate-50/70 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#073A78] dark:text-white">内置演示兜底模式</span>
                <span className="rounded-full bg-[#0D9488]/15 px-2 py-0.5 text-[10px] font-semibold text-[#0D9488]">
                  默认推荐
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                离线流式打字机效果，零网络依赖，确保汇报现场 100% 稳定零卡顿。
              </p>
            </button>

            <button
              type="button"
              onClick={() => setDraft((p) => ({ ...p, mode: 'api' }))}
              className={`rounded-xl border p-3 text-left transition ${
                draft.mode === 'api'
                  ? 'border-[#0D9488] bg-[#0D9488]/5 ring-1 ring-[#0D9488]'
                  : isDark
                    ? 'border-slate-700 bg-slate-900/50 hover:border-slate-600'
                    : 'border-slate-200 bg-slate-50/70 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#073A78] dark:text-white">国产大模型 API 模式</span>
                <span className="rounded-full bg-indigo-500/15 px-2 py-0.5 text-[10px] font-semibold text-indigo-600 dark:text-indigo-300">
                  OpenAI 兼容
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                支持通义千问 Qwen / DeepSeek 实时流式联调，异常时自动回退兜底模式。
              </p>
            </button>
          </div>

          {/* API 详细参数 */}
          {draft.mode === 'api' && (
            <div
              className={`space-y-3 rounded-2xl border p-4 ${
                isDark ? 'border-slate-700/80 bg-slate-900/50' : 'border-slate-200 bg-slate-50/60'
              }`}
            >
              {/* 预设模板选择 */}
              <div>
                <label className="mb-1.5 block font-semibold text-slate-600 dark:text-slate-300">
                  快捷端点预设
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {(['qwen', 'deepseek', 'custom'] as LLMProviderPreset[]).map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => applyPreset(key)}
                      className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition ${
                        draft.provider === key
                          ? 'border-[#073A78] bg-[#073A78] text-white'
                          : isDark
                            ? 'border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {LLM_PROVIDER_PRESETS[key].label}
                    </button>
                  ))}
                </div>
                <p className="mt-1 text-[10px] text-slate-400">
                  {LLM_PROVIDER_PRESETS[draft.provider].hint}
                </p>
              </div>

              {/* Base URL */}
              <div>
                <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                  Base URL（OpenAI 兼容协议）
                </label>
                <input
                  type="text"
                  value={draft.baseUrl}
                  onChange={(e) => setDraft((p) => ({ ...p, baseUrl: e.target.value }))}
                  placeholder="https://dashscope.aliyuncs.com/compatible-mode/v1"
                  className={`w-full rounded-xl border px-3 py-2 font-mono text-xs outline-none focus:border-[#073A78] ${
                    isDark
                      ? 'border-slate-700 bg-slate-900 text-white'
                      : 'border-slate-200 bg-white text-slate-900'
                  }`}
                />
              </div>

              {/* Model Name */}
              <div>
                <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                  Model Name
                </label>
                <input
                  type="text"
                  value={draft.modelName}
                  onChange={(e) => setDraft((p) => ({ ...p, modelName: e.target.value }))}
                  placeholder="qwen-plus 或 deepseek-chat"
                  className={`w-full rounded-xl border px-3 py-2 font-mono text-xs outline-none focus:border-[#073A78] ${
                    isDark
                      ? 'border-slate-700 bg-slate-900 text-white'
                      : 'border-slate-200 bg-white text-slate-900'
                  }`}
                />
              </div>

              {/* API Key */}
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="font-semibold text-slate-600 dark:text-slate-300">
                    API Key（仅保存在当前浏览器 localStorage，绝不硬编码或上传）
                  </label>
                  {draft.apiKey && (
                    <button
                      type="button"
                      onClick={handleClearKey}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-red-600 hover:underline dark:text-red-400"
                    >
                      <Trash2 className="h-3 w-3" />
                      一键清空 Key
                    </button>
                  )}
                </div>
                <div className="relative">
                  <input
                    type={showKey ? 'text' : 'password'}
                    value={draft.apiKey}
                    onChange={(e) => setDraft((p) => ({ ...p, apiKey: e.target.value }))}
                    placeholder="sk-xxxxxxxxxxxxxxxxxxxxxxxx"
                    className={`w-full rounded-xl border py-2 pl-3 pr-9 font-mono text-xs outline-none focus:border-[#073A78] ${
                      isDark
                        ? 'border-slate-700 bg-slate-900 text-white'
                        : 'border-slate-200 bg-white text-slate-900'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {/* 连通性测试 */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  disabled={testing}
                  onClick={handleTest}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#0D9488] bg-[#0D9488]/10 px-3 py-1.5 text-xs font-semibold text-[#0D9488] transition hover:bg-[#0D9488]/20 disabled:opacity-50"
                >
                  {testing ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Wifi className="h-3.5 w-3.5" />
                  )}
                  <span>{testing ? '正在测试连通性...' : '测试连通性'}</span>
                </button>
                <span className="flex items-center gap-1 text-[10px] text-slate-400">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                  所有真实回复均经本地六类安全门控后置校验
                </span>
              </div>

              {testResult && (
                <div
                  className={`flex items-start gap-2 rounded-xl px-3 py-2 text-[11px] ${
                    testResult.ok
                      ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                      : 'bg-amber-500/10 text-amber-800 dark:text-amber-300'
                  }`}
                >
                  {testResult.ok ? (
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  )}
                  <span>{testResult.message}</span>
                </div>
              )}
            </div>
          )}

          {/* 底部按钮 */}
          <div className="flex justify-end gap-2 border-t border-slate-200/80 pt-3 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
            >
              取消
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              className="rounded-xl bg-[#073A78] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#0E4F9E]"
            >
              保存并应用配置
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
