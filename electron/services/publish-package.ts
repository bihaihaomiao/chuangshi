/**
 * 多平台发布素材包
 *
 * 一次导出，按平台生成可直接粘贴的标题 / 描述 / 话题和文件清单，
 * 避免在不同平台之间反复改名、改字数、补话题。
 * 真正的平台上传仍由用户在对应平台完成（各平台未开放稳定的第三方发布接口）。
 */

import { dialog } from "electron";
import { existsSync } from "node:fs";
import { copyFile, mkdir, writeFile } from "node:fs/promises";
import { extname, join } from "node:path";

export type PublishPlatformId =
  | "douyin"
  | "channels"
  | "kuaishou"
  | "xiaohongshu";

export interface PublishPlatformPreset {
  id: PublishPlatformId;
  name: string;
  titleLimit: number;
  descriptionLimit: number;
  coverRatio: string;
  tips: string[];
}

export const PUBLISH_PLATFORMS: PublishPlatformPreset[] = [
  {
    id: "douyin",
    name: "抖音",
    titleLimit: 55,
    descriptionLimit: 1000,
    coverRatio: "9:16 竖屏，建议 1080×1920",
    tips: [
      "标题前 20 字决定完播率，把冲突或结果放最前面",
      "话题建议 3~5 个，垂类词 + 泛流量词搭配",
      "发布后 1 小时内回复评论，帮助进入下一级流量池",
    ],
  },
  {
    id: "channels",
    name: "视频号",
    titleLimit: 22,
    descriptionLimit: 1000,
    coverRatio: "9:16 竖屏，建议 1080×1920",
    tips: [
      "标题偏口语化，避免过度营销词",
      "可挂公众号文章承接长内容",
      "社交推荐权重高，发布后转发到社群效果更好",
    ],
  },
  {
    id: "kuaishou",
    name: "快手",
    titleLimit: 50,
    descriptionLimit: 500,
    coverRatio: "9:16 竖屏，建议 1080×1920",
    tips: [
      "老铁文化，标题用第一人称更容易拉近距离",
      "话题带上同城标签可获得本地流量",
    ],
  },
  {
    id: "xiaohongshu",
    name: "小红书",
    titleLimit: 20,
    descriptionLimit: 1000,
    coverRatio: "3:4 或 9:16，封面文字不超过 2 行",
    tips: [
      "标题 20 字以内，关键词前置",
      "正文分点排版，结尾抛一个互动问题",
      "话题 5~8 个，优先带品类词",
    ],
  },
];

export interface PublishPackagePayload {
  videoPath: string;
  coverPath?: string;
  title: string;
  description: string;
  tags: string[];
  platforms: PublishPlatformId[];
  outputDir?: string;
}

export interface PublishPackageResult {
  success: boolean;
  canceled?: boolean;
  outputDir?: string;
  platforms?: Array<{ id: PublishPlatformId; name: string; dir: string }>;
  error?: string;
}

function sanitizeFileName(name: string): string {
  return name
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 40);
}

function truncate(text: string, limit: number): string {
  return Array.from(text.trim()).slice(0, limit).join("");
}

function normalizeTags(tags: string[]): string[] {
  return Array.from(
    new Set(
      tags
        .map((tag) => tag.replace(/^#+/, "").trim())
        .filter(Boolean),
    ),
  ).slice(0, 10);
}

function buildPlatformMarkdown(
  preset: PublishPlatformPreset,
  payload: {
    title: string;
    description: string;
    tags: string[];
    videoName: string;
    coverName?: string;
  },
): string {
  const title = truncate(payload.title || "未命名作品", preset.titleLimit);
  const description = truncate(payload.description, preset.descriptionLimit);
  const hashtags = payload.tags.map((tag) => `#${tag}`).join(" ");

  return [
    `# ${preset.name} · 发布信息`,
    "",
    `## 标题（${Array.from(title).length}/${preset.titleLimit} 字）`,
    "",
    title,
    "",
    "## 正文 / 描述",
    "",
    description || "（未填写）",
    "",
    `## 话题（${payload.tags.length} 个）`,
    "",
    hashtags || "（未填写）",
    "",
    "## 素材",
    "",
    `- 视频：../素材/${payload.videoName}`,
    payload.coverName ? `- 封面：../素材/${payload.coverName}` : "- 封面：未提供（使用平台自动截帧）",
    "",
    `## 封面规格`,
    "",
    preset.coverRatio,
    "",
    "## 平台发布提示",
    "",
    ...preset.tips.map((tip) => `- ${tip}`),
    "",
    "## 发布检查清单",
    "",
    "- [ ] 视频、封面已上传并预览正常",
    "- [ ] 标题、描述、话题已填入",
    "- [ ] 已确认无版权 / 违规风险",
    "- [ ] 已选择合适发布时间",
    "",
  ].join("\n");
}

export async function buildPublishPackage(
  payload: PublishPackagePayload,
): Promise<PublishPackageResult> {
  if (!payload.videoPath || !existsSync(payload.videoPath)) {
    return { success: false, error: "请先选择要发布的视频文件" };
  }

  const platforms = PUBLISH_PLATFORMS.filter((preset) =>
    payload.platforms.includes(preset.id),
  );
  if (!platforms.length) {
    return { success: false, error: "请至少选择一个发布平台" };
  }

  let outputRoot = payload.outputDir;
  if (!outputRoot) {
    const result = await dialog.showOpenDialog({
      title: "选择发布包导出目录",
      properties: ["openDirectory", "createDirectory"],
    });
    if (result.canceled || !result.filePaths.length) {
      return { success: false, canceled: true };
    }
    outputRoot = result.filePaths[0];
  }

  try {
    const timestamp = Date.now();
    const titleForDir = sanitizeFileName(payload.title) || "未命名作品";
    const packageDir = join(
      outputRoot,
      `发布包_${titleForDir}_${timestamp}`,
    );
    const assetsDir = join(packageDir, "素材");
    await mkdir(assetsDir, { recursive: true });

    const videoExt = extname(payload.videoPath) || ".mp4";
    const videoName = `视频${videoExt}`;
    await copyFile(payload.videoPath, join(assetsDir, videoName));

    let coverName: string | undefined;
    if (payload.coverPath && existsSync(payload.coverPath)) {
      const coverExt = extname(payload.coverPath) || ".jpg";
      coverName = `封面${coverExt}`;
      await copyFile(payload.coverPath, join(assetsDir, coverName));
    }

    const tags = normalizeTags(payload.tags);
    const resultPlatforms: Array<{
      id: PublishPlatformId;
      name: string;
      dir: string;
    }> = [];

    for (const preset of platforms) {
      const platformDir = join(packageDir, preset.name);
      await mkdir(platformDir, { recursive: true });

      const title = truncate(payload.title || "未命名作品", preset.titleLimit);
      const description = truncate(
        payload.description,
        preset.descriptionLimit,
      );

      await writeFile(
        join(platformDir, "发布信息.md"),
        buildPlatformMarkdown(preset, {
          title,
          description,
          tags,
          videoName,
          coverName,
        }),
        "utf8",
      );

      await writeFile(
        join(platformDir, "metadata.json"),
        JSON.stringify(
          {
            platform: preset.id,
            platformName: preset.name,
            title,
            description,
            tags,
            video: `../素材/${videoName}`,
            cover: coverName ? `../素材/${coverName}` : undefined,
            generatedAt: new Date(timestamp).toISOString(),
          },
          null,
          2,
        ),
        "utf8",
      );

      resultPlatforms.push({
        id: preset.id,
        name: preset.name,
        dir: platformDir,
      });
    }

    await writeFile(
      join(packageDir, "发布总览.md"),
      [
        `# 发布包 · ${payload.title || "未命名作品"}`,
        "",
        `- 生成时间：${new Date(timestamp).toLocaleString("zh-CN")}`,
        `- 视频：素材/${videoName}`,
        `- 封面：${coverName ? `素材/${coverName}` : "未提供"}`,
        `- 平台：${platforms.map((item) => item.name).join("、")}`,
        "",
        "## 平台清单",
        "",
        "| 平台 | 标题字数 | 话题 | 发布信息 |",
        "| --- | --- | --- | --- |",
        ...platforms.map((preset) => {
          const title = truncate(
            payload.title || "未命名作品",
            preset.titleLimit,
          );
          return `| ${preset.name} | ${Array.from(title).length}/${preset.titleLimit} | ${tags.length} 个 | ${preset.name}/发布信息.md |`;
        }),
        "",
        "## 使用方式",
        "",
        "1. 打开对应平台目录下的 `发布信息.md`，复制标题、正文和话题",
        "2. 上传 `素材` 目录中的视频与封面",
        "3. 按检查清单逐项确认后发布",
        "",
      ].join("\n"),
      "utf8",
    );

    return {
      success: true,
      outputDir: packageDir,
      platforms: resultPlatforms,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "生成发布包失败",
    };
  }
}
