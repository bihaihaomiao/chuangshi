# 创世纪 · 超级IP智能体（整合版）

一套本地运行的「短视频 IP 生产流水线」桌面端：从抖音爆款拆解、文案仿写、声音克隆、对口型，到字幕、封面、画中画、背景音乐和导出，全部在一个窗口内完成。

本仓库是在 GitHub 开源项目 **超级 IP 智能体** 基础上复刻，并整合了同类项目中更实用的工程能力与功能。

---

## 一、选型说明

调研 GitHub 上的同类项目后，选择综合完成度最高的一个作为复刻基座：

| 项目 | 技术栈 | 说明 | 结论 |
| --- | --- | --- | --- |
| `WuPeiqi/free_super_agent` | Electron + Vue 3 + TS | 功能链路最完整（拆解 / 改写 / 克隆 / 对口型 / 字幕 / 画中画 / 导出），分层清晰，更新最活跃 | **复刻基座** |
| `qietiao/qietiao_ai` | Electron + React | MIT 许可、工程化完善（ESLint / 自动更新 / 跨平台打包），但业务代码较薄 | 借鉴工程化与发布能力 |
| `overtimer78/super_agent_v2` | Python | 批量生产脚本、默认 BGM | 借鉴背景音乐环节 |
| `gaofee/super_agent_v2.9` | Python | 完整后端流水线（ASR / TTS / 数字人 / 多平台发布） | 借鉴多平台发布设计 |

---

## 二、功能清单

### 复刻的完整链路

- **抖音拆解**：粘贴分享链接，自动下载视频、提取文案、拆解结构
- **文案改写**：流式生成，支持主模型失败后自动切换备用模型
- **声音克隆**：上传参考音频，试听与音色复用
- **对口型**：本地视频 / 抖音素材直接驱动
- **字幕**：识别、逐条编辑、字体 / 字号 / 描边可调
- **封面**：模板、标题、字体、导出
- **画中画**：图片素材按字幕区间叠加
- **一键导出**：原视频 + 成品视频 + 封面统一归档

### 本次整合的能力

| 能力 | 来源 | 说明 |
| --- | --- | --- |
| 背景音乐混音 | `super_agent_v2` 系列 | 本地音乐库导入、试听、音量 / 原声比例、循环铺满、结尾淡出，导出时由 ffmpeg 真正混音 |
| 多平台发布包 | `qietiao_ai` / `super_agent_v2.9` | 一键生成抖音 / 视频号 / 快手 / 小红书四套标题、正文、话题与素材目录，内置各平台字数上限和发布清单 |
| 任务中心 | 工程化补齐 | 每次导出自动记录产物、耗时与失败原因，可打开目录、删除或清空记录 |
| 版本检查 | `qietiao_ai` | 可配置更新源，检查新版本并跳转下载页（未配置时不发起网络请求） |
| 工程分层 | 复刻 + 扩展 | 主进程能力按 `services/*` 拆分，渲染层按 `components / composables / config / types` 分层，新增能力均有独立类型定义 |
| 跨平台打包 | `qietiao_ai` | 新增 `build:mac` / `build:linux`，CI 覆盖 Windows 与 macOS |

> 平台上传仍由用户在对应平台完成：各平台没有稳定开放的第三方发布接口，本项目只把「发布前的准备工作」自动化。

---

## 三、目录结构

```
.
├── electron/                 # 主进程
│   ├── main.ts               # 窗口、IPC、协议、应用生命周期
│   ├── preload.ts            # 暴露给渲染进程的 desktopApi
│   └── services/
│       ├── bgm.ts            # 背景音乐库（导入 / 扫描 / 删除 / 试听地址）
│       ├── publish-package.ts# 多平台发布包生成
│       ├── task-history.ts   # 导出任务历史（userData/task-history.json）
│       ├── update-check.ts   # 版本检查（可配置 feed）
│       ├── video-render.ts   # ffmpeg 渲染（字幕 / 画中画 / 封面 / BGM）
│       └── ...               # 拆解、改写、克隆、对口型、字幕识别等
├── src/                      # 渲染进程
│   ├── components/           # 功能列与弹层
│   ├── composables/          # 跨组件状态（工作流、BGM、画中画等）
│   ├── config/               # 平台、字体等静态配置
│   ├── types/                # BGM / 发布包 / 任务 / 更新类型
│   └── assets/               # 样式与字体
├── assets/bgm/               # 可选的内置背景音乐目录
├── .github/workflows/        # Windows / macOS 构建与 Release
└── electron.vite.config.ts
```

---

## 四、开发与构建

要求：Node.js 24+，npm 10+。

```bash
npm install        # 安装依赖（会下载对应平台的 ffmpeg 二进制）
npm run dev        # 本地开发
npm run typecheck  # 类型检查
npm run build      # 类型检查 + 编译
npm run build:win  # Windows 便携版
npm run build:mac  # macOS dmg
npm run build:linux# Linux AppImage
```

### 更新源配置

版本检查读取 `userData/update-config.json`，或环境变量 `SUPER_AGENT_UPDATE_FEED`：

```json
{
  "feedUrl": "https://example.com/super-agent/latest.json"
}
```

`feedUrl` 返回：

```json
{
  "version": "2.1.0",
  "url": "https://example.com/download",
  "notes": "本次更新内容"
}
```

未配置时点击版本号只会提示「尚未配置更新源」，不会发起请求。

### 背景音乐

- 界面点击「导入音乐」，文件会复制到 `userData/bgm`
- 开发态也可把音频放到 `assets/bgm/` 作为内置曲目；打包时该目录会进入 `resources/bgm`
- 支持 mp3 / m4a / wav / aac / ogg / flac

---

## 五、上游与许可

- 上游项目：[`WuPeiqi/free_super_agent`](https://github.com/wupeiqi/free_super_agent)（README 自述为「开源免费版」，但仓库中未附 LICENSE 文件）
- 工程化与发布能力参考：[`qietiao/qietiao_ai`](https://github.com/qietiao/qietiao_ai)（MIT）
- 背景音乐与发布流程参考：`overtimer78/super_agent_v2`、`gaofee/super_agent_v2.9`

**请注意**：上游仓库未声明开源许可证。本仓库仅用于个人学习与二次开发；在商用、闭源分发或对外提供服务前，请先联系上游作者确认授权范围。
