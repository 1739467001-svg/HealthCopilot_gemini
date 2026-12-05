# 健康管家 · HealthCopilot（车端医疗健康智能体 Web 交互演示原型）

> **中国科学院杭州医学研究所（人工智能与智慧医疗中心） × 小鹏汽车 共研演示原型**
>
> HealthCopilot is an interactive in-vehicle medical health copilot Web demo featuring real rPPG physiological signal QC (`example.csv`), dual-track watch fusion scoring with exponential offline decay, millisecond-level SOC fast-path alerts, FACE ID passenger UFS isolation, and 6-gate medical safety guardrails.

---

## 核心特性

- **真实生理数据与 SOC 前置质控（S1 `example.csv` 实测）**
  - 通过脚本自动解析 181 行原始车端 rPPG 数据，真实计算心率有效覆盖率（`94.5%`）、均值（`68.67 bpm`）、短窗 PRV（`RMSSD 106.83 ms`）、`0–30s` 冷启动过滤区、`69–73s` 冻结帧与 `22s` HR/MeanNN 互相关滑窗相位差。
  - 新用户 `<7 天` 处于建档冷启动期，不强行输出综合评分；缺失独立呼吸通道时诚实降级展示，绝不由 HRV/PRV 反推呼吸率。
- **双轨一致性融合评分与断流平滑衰减（S2 → S3 → S4）**
  - 实时计算核心骨架分与可穿戴残差修正：$S_{\text{total}} = \text{Clamp}(S_{\text{base}} + \alpha(t) \cdot \text{Clip}(R_{\text{adv}}, -10, +10), 0, 100)$。
  - 支持华为手表实时开关与 **断流 0 / 3 / 7 / 14 天** 指数衰减模拟（$\alpha(t)=e^{-0.08t}$），杜绝跨端分数剧烈跳变；S4 慢病场景支持高风险（晨起家庭血压偏高）**显式透传**不被平滑算法掩盖。
- **行车工况闭环与防打扰机制（P0 能力）**
  - **静默巡航（默认）**：车机首页顶部仅展示低干扰呼吸态提示（`OMS 静默守护中 · 行车不打扰`）。
  - **高负荷抑制（Chat Agents）**：识别高速变道/复杂路况时自动暂缓非紧急环境贴士推送，并实时记录调度日志。
  - **极端心率预警（SOC 快路径）**：绕过大模型推理毫秒级弹出安全预警浮层（`128 bpm` 持续 >10 分钟），内置 3 项座舱联动恢复操作（空调降温通风、导航服务区/医院、安抚语音播报）。
- **FACE ID 多乘员 UFS 隔离**
  - 支持 `FACE ID ① 主驾`（关联 S1–S4 演示档案）与 `FACE ID ② 家庭成员 · 张先生`（独立 UFS 档案：静息基线 `64 bpm`、21 天、无慢病、91 分）一键切换，数据严格隔离零污染。
- **RFI 核心评测全项可视对齐（B46 / B47 / E10–E44）**
  - **同人四组合一致性对照（B46）**：首页高亮展示同一用户「① 纯车端 OMS / ② 车端+穿戴 / ③ 车端+体检 / ④ 车端+穿戴+体检」一键切换，直观验证核心骨架分锚定与跨组合结论零矛盾。
  - **11 大健康模块能力与医学边界矩阵（E21–E44）**：按「车端直接支持 / 穿戴解锁 / 体检与问诊解锁 / 可选问卷」分层展示全部 11 类 RFI 模块，诚实标明光学监测物理边界，拒绝无依据硬编。
  - **多轮问答三要素溯源与主动追问（B47）**：支持 ≥3 轮上下文对话，每条回复附带「来源记录｜数据时段｜适用限制」溯源条与可一键点击的「主动追问缺失信息」续写芯片。
  - **全品类多源设备矩阵（E10–E18）**：展示华为手表、Apple Watch、小米、vivo、Oura Ring 及家用血压计、血糖仪、体检 PDF 端侧 OCR 接入方案。
- **双视口与日/夜座舱双模**
  - 支持 **车机 16:9 横屏（XP 健康 APP）** 与 **手机竖屏（XP 车主 APP）** 实时切换，全量 ECharts 图表挂载 `ResizeObserver` 自适应无裁切。
  - 默认 **日间座舱模式**（`#F7F6F2` 温润浅米白），支持一键切换 **夜间座舱模式**（`#0E1525` 低眩光深空蓝灰）。
- **端侧医疗安全门控与国产大模型 API 联调**
  - 内置六类医疗安全门控（输入门控、约束生成、输出校验、状态留痕、降级隔离、人在回路）与红线词实时拦截改写；PRV 指标严格遵循「不宜直接对标 5 分钟 ECG 常模，仅作个人纵向对比」口径。
  - 默认开启 **内置演示兜底流式模式**，并支持一键切换 **国产大模型 API 模式**（OpenAI 兼容协议，内置通义千问 Qwen / DeepSeek 预设、连通性测试与异常自动回退）。
  - 右侧可折叠 **工程与安全透视抽屉（`TechInspector`）** 实时展示 `3B (INT4)` / `7B (INT4)` / `≤10B (XCCP2.0 仿真)` 运行指标、SOC 质控、双轨评分拆解、审计日志与报告质量评测卡。

---

## 目录结构

```text
HealthCopilot_gemini/
├── README.md                  # 项目说明与部署指南
├── web_demo_prd.md            # Web 交互演示原型需求文档（PRD）
├── example.csv                # 小鹏车端实测 3 分钟 rPPG 原始数据（181 行）
├── 研究所Logo/                 # 研究所与智慧医疗中心官方 Logo 资源
└── xpeng-health-demo/         # Vite + React 18 + TypeScript + Tailwind + ECharts 前端工程
    ├── public/                # 静态 Logo 资源
    ├── scripts/convertCsv.mjs # example.csv 自动解析转换脚本
    └── src/
        ├── data/              # 真实 CSV 数据、S1–S4 剧本、家庭成员隔离档案、VIP Doctor 指南库
        ├── engine/            # signalProcessor / consistencyScorer / safetyGuard 核心引擎
        ├── services/          # llmService 国产大模型流式适配器与兜底引擎
        └── components/        # 双视口框架、4 大主页面、工程透视抽屉、API 设置弹窗
```

---

## 本地快速启动

需要 Node.js 18+ 环境：

```bash
cd xpeng-health-demo
npm install

# 本地开发模式（默认 http://localhost:5173）
npm run dev

# 类型检查与生产打包（产物位于 xpeng-health-demo/dist）
npx tsc -b && npm run build

# 本地预览生产构建包（默认 http://localhost:4173）
npm run preview
```

---

## 云端静态部署参考（Nginx）

本项目已配置相对路径构建（`base: './'`），生成的 `xpeng-health-demo/dist/` 为纯前端静态资源，可直接挂载至根路径或任意子路径（如 `/xpeng-health-demo/`）：

```nginx
location /xpeng-health-demo/ {
    alias /srv/apps/xpeng-health-demo/dist/;
    index index.html;
    try_files $uri $uri/ /xpeng-health-demo/index.html;
}
```

---

## 医疗合规声明

本项目为智能座舱健康管理演示原型，所有生理指标解读与趋势分析仅用于个人纵向健康参考，**不构成临床疾病诊断、医学处方或药物剂量调整依据**。如出现胸痛、持续心悸、呼吸困难等不适症状，请及时前往正规医疗机构就诊。
