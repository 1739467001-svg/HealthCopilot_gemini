import { useEffect, useState } from 'react';
import {
  AlertCircle,
  BookmarkPlus,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  ShieldCheck,
  Sparkles,
  Trash2,
  Wifi,
  X,
} from 'lucide-react';
import {
  clearStoredApiKey,
  deleteLLMProfile,
  LLM_PROVIDER_PRESETS,
  loadSavedLLMProfiles,
  saveLLMConfig,
  saveLLMProfile,
  testLLMConnection,
} from '../services/llmService';
import type {
  LLMConfig,
  LLMProviderPreset,
  ModelTier,
  SavedLLMProfile,
  ThemeMode,
} from '../types/health';

interface LLMSettingsModalProps {
  open: boolean;
  config: LLMConfig;
  modelTier: ModelTier;
  onChangeModelTier: (tier: ModelTier) => void;
  theme: ThemeMode;
  onClose: () => void;
  onSave: (next: LLMConfig) => void;
}

const PROVIDER_ORDER: LLMProviderPreset[] = [
  'qwen',
  'deepseek',
  'zhipu',
  'moonshot',
  'doubao',
  'siliconflow',
  'custom',
];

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
  const [savedProfiles, setSavedProfiles] = useState<SavedLLMProfile[]>(() =>
    loadSavedLLMProfiles()
  );
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  useEffect(() => {
    if (open) {
      setDraft(config);
      setSavedProfiles(loadSavedLLMProfiles());
      setTestResult(null);
    }
  }, [open, config]);

  if (!open) return null;

  const isDark = theme === 'dark';

  const applyPreset = (provider: LLMProviderPreset) => {
    const preset = LLM_PROVIDER_PRESETS[provider];
    setDraft((prev) => ({
      ...prev,
      mode: 'api',
      provider,
      baseUrl: preset.baseUrl,
      modelName: preset.defaultModel,
    }));
    setTestResult(null);
  };

  const handleSaveAsProfile = () => {
    const label = `${LLM_PROVIDER_PRESETS[draft.provider].shortLabel} · ${draft.modelName || '默认'}`;
    const profile: SavedLLMProfile = {
      id: `${draft.provider}_${draft.modelName}_${Date.now()}`,
      name: label,
      provider: draft.provider,
      baseUrl: draft.baseUrl,
      apiKey: draft.apiKey,
      modelName: draft.modelName,
      temperature: draft.temperature ?? 0.3,
    };
    setSavedProfiles(saveLLMProfile(profile));
    setTestResult({ ok: true, message: `已保存模型配置档案「${label}」，后续可一键热切换对比` });
  };

  const handleLoadProfile = (profile: SavedLLMProfile) => {
    setDraft({
      mode: 'api',
      provider: profile.provider,
      baseUrl: profile.baseUrl,
      apiKey: profile.apiKey,
      modelName: profile.modelName,
      temperature: profile.temperature ?? 0.3,
    });
    setTestResult({ ok: true, message: `已切换至已保存档案「${profile.name}」` });
  };

  const handleDeleteProfile = (id: string) => {
    setSavedProfiles(deleteLLMProfile(id));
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
    setTestResult({ ok: true, message: '已清除当前配置中的 API Key' });
  };

  const handleConfirm = () => {
    saveLLMConfig(draft);
    onSave(draft);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-sm">
      <div
        className={`my-auto w-full max-w-2xl rounded-2xl border p-5 shadow-2xl ${
          isDark
            ? 'border-[#24324B] bg-[#162033] text-slate-100'
            : 'border-[#E6E3DC] bg-white text-slate-900'
        }`}
      >
        {/* 顶栏 */}
        <div className="flex items-center justify-between border-b border-slate-200/80 pb-3 dark:border-[#24324B]">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#0D9488]" />
            <div>
              <h3 className="text-sm font-bold text-[#073A78] dark:text-white">
                国产大模型多引擎接入中心（OpenAI 兼容网关）
              </h3>
              <p className="text-[10px] text-slate-400">
                实时赋能：行程报告 AI 重写 · 智能体多轮问诊 · RFI 四组合一致性交叉评估
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-3.5 text-xs">
          {/* 端侧模型规格档位 */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 px-3 py-2 dark:border-[#24324B]">
            <span className="font-semibold text-slate-600 dark:text-slate-300">
              端侧参考规格档位（RFI B49）
            </span>
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-0.5 dark:bg-[#0E1525]">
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

          {/* 运行模式切换 */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setDraft((p) => ({ ...p, mode: 'fallback' }))}
              className={`rounded-xl border p-3 text-left transition ${
                draft.mode === 'fallback'
                  ? 'border-[#073A78] bg-[#073A78]/5 ring-1 ring-[#073A78] dark:bg-sky-500/10'
                  : isDark
                    ? 'border-[#24324B] bg-[#0E1525]/60 hover:border-slate-600'
                    : 'border-[#E6E3DC] bg-[#FAF9F6] hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#073A78] dark:text-white">内置智能体兜底模式</span>
                <span className="rounded-full bg-[#0D9488]/15 px-2 py-0.5 text-[10px] font-semibold text-[#0D9488]">
                  零依赖推荐
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                离线多轮记忆流式引擎，零网络延迟，保障现场演示 100% 稳定。
              </p>
            </button>

            <button
              type="button"
              onClick={() => setDraft((p) => ({ ...p, mode: 'api' }))}
              className={`rounded-xl border p-3 text-left transition ${
                draft.mode === 'api'
                  ? 'border-[#0D9488] bg-[#0D9488]/5 ring-1 ring-[#0D9488]'
                  : isDark
                    ? 'border-[#24324B] bg-[#0E1525]/60 hover:border-slate-600'
                    : 'border-[#E6E3DC] bg-[#FAF9F6] hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#073A78] dark:text-white">国产大模型 API 模式</span>
                <span className="rounded-full bg-indigo-500/15 px-2 py-0.5 text-[10px] font-semibold text-indigo-600 dark:text-indigo-300">
                  7 大厂商预设
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                支持通义千问 / DeepSeek / 智谱 GLM / Kimi / 豆包 / 硅基流动实时联调与热切换。
              </p>
            </button>
          </div>

          {/* 国产 API 配置详情 */}
          {draft.mode === 'api' && (
            <div
              className={`space-y-3 rounded-2xl border p-4 ${
                isDark ? 'border-[#24324B] bg-[#0E1525]/70' : 'border-[#E6E3DC] bg-[#FAF9F6]'
              }`}
            >
              {/* 已保存的多模型档案热切换条 */}
              {savedProfiles.length > 0 && (
                <div>
                  <div className="mb-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    已保存的模型配置（点击一键热切换）：
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {savedProfiles.map((p) => (
                      <div
                        key={p.id}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#0D9488]/40 bg-[#0D9488]/10 px-2 py-1 text-[11px] font-medium text-[#073A78] dark:text-teal-200"
                      >
                        <button
                          type="button"
                          onClick={() => handleLoadProfile(p)}
                          className="hover:underline"
                        >
                          {p.name}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteProfile(p.id)}
                          title="删除该配置档案"
                          className="ml-0.5 text-slate-400 hover:text-red-500"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 7 大国产模型快捷预设 */}
              <div>
                <label className="mb-1.5 block font-semibold text-slate-600 dark:text-slate-300">
                  选择国产大模型厂商模板
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {PROVIDER_ORDER.map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => applyPreset(key)}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                        draft.provider === key
                          ? 'border-[#073A78] bg-[#073A78] text-white shadow-sm'
                          : isDark
                            ? 'border-[#24324B] bg-[#162033] text-slate-300 hover:bg-slate-800'
                            : 'border-[#E6E3DC] bg-white text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {LLM_PROVIDER_PRESETS[key].shortLabel}
                    </button>
                  ))}
                </div>
                <p className="mt-1 text-[10px] text-slate-400">
                  {LLM_PROVIDER_PRESETS[draft.provider].hint}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                    Base URL（OpenAI 兼容）
                  </label>
                  <input
                    type="text"
                    value={draft.baseUrl}
                    onChange={(e) => setDraft((p) => ({ ...p, baseUrl: e.target.value }))}
                    placeholder="https://dashscope.aliyuncs.com/compatible-mode/v1"
                    className={`w-full rounded-xl border px-3 py-2 font-mono text-[11px] outline-none focus:border-[#073A78] ${
                      isDark
                        ? 'border-[#24324B] bg-[#162033] text-white'
                        : 'border-[#E6E3DC] bg-white text-slate-900'
                    }`}
                  />
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                    Model Name / 接入点 ID
                  </label>
                  <input
                    type="text"
                    value={draft.modelName}
                    onChange={(e) => setDraft((p) => ({ ...p, modelName: e.target.value }))}
                    placeholder="qwen-plus / deepseek-chat / glm-4-plus"
                    className={`w-full rounded-xl border px-3 py-2 font-mono text-[11px] outline-none focus:border-[#073A78] ${
                      isDark
                        ? 'border-[#24324B] bg-[#162033] text-white'
                        : 'border-[#E6E3DC] bg-white text-slate-900'
                    }`}
                  />
                </div>
              </div>

              {/* API Key + 温度 */}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <div className="mb-1 flex items-center justify-between">
                    <label className="font-semibold text-slate-600 dark:text-slate-300">
                      API Key（仅存本机浏览器 localStorage）
                    </label>
                    {draft.apiKey && (
                      <button
                        type="button"
                        onClick={handleClearKey}
                        className="inline-flex items-center gap-1 text-[10px] font-medium text-red-600 hover:underline dark:text-red-400"
                      >
                        <Trash2 className="h-3 w-3" />
                        清空
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      type={showKey ? 'text' : 'password'}
                      value={draft.apiKey}
                      onChange={(e) => setDraft((p) => ({ ...p, apiKey: e.target.value }))}
                      placeholder="sk-xxxxxxxxxxxxxxxxxxxxxxxx"
                      className={`w-full rounded-xl border py-2 pl-3 pr-9 font-mono text-[11px] outline-none focus:border-[#073A78] ${
                        isDark
                          ? 'border-[#24324B] bg-[#162033] text-white'
                          : 'border-[#E6E3DC] bg-white text-slate-900'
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

                <div>
                  <label className="mb-1 flex items-center justify-between font-semibold text-slate-600 dark:text-slate-300">
                    <span>采样温度</span>
                    <span className="font-mono text-[#0D9488]">
                      {(draft.temperature ?? 0.3).toFixed(1)}
                    </span>
                  </label>
                  <input
                    type="range"
                    min="0"
                    max="0.8"
                    step="0.1"
                    value={draft.temperature ?? 0.3}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, temperature: Number(e.target.value) }))
                    }
                    className="mt-2.5 w-full accent-[#073A78]"
                  />
                </div>
              </div>

              {/* 连通性测试 + 保存为常用模型 */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex flex-wrap items-center gap-2">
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
                    <span>{testing ? '测试中...' : '测试连通性'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleSaveAsProfile}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#073A78]/30 bg-white px-3 py-1.5 text-xs font-semibold text-[#073A78] transition hover:bg-slate-50 dark:border-sky-500/40 dark:bg-[#162033] dark:text-sky-300"
                  >
                    <BookmarkPlus className="h-3.5 w-3.5" />
                    <span>存为常用档案</span>
                  </button>
                </div>

                <span className="flex items-center gap-1 text-[10px] text-slate-400">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                  所有输出均经六类安全门控后置校验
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
          <div className="flex justify-end gap-2 border-t border-slate-200/80 pt-3 dark:border-[#24324B]">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-[#24324B] dark:text-slate-300"
            >
              取消
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              className="rounded-xl bg-[#073A78] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#0E4F9E]"
            >
              保存并应用至全系统
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
