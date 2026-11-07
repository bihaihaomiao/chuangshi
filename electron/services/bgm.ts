/**
 * 背景音乐库
 *
 * - 用户导入的曲目存放在 userData/bgm，可跨版本保留
 * - 开发态会额外扫描仓库内 assets/bgm（打包态由 extraResources 提供）
 */

import { app, dialog } from "electron";
import { existsSync } from "node:fs";
import { copyFile, mkdir, readdir, stat, unlink } from "node:fs/promises";
import { basename, extname, join } from "node:path";

const AUDIO_EXTENSIONS = new Set([".mp3", ".m4a", ".wav", ".aac", ".ogg", ".flac"]);

export interface BgmTrack {
  id: string;
  name: string;
  source: "builtin" | "imported";
  filePath: string;
  previewUrl: string;
  size: number;
}

export function getUserBgmDir(): string {
  return join(app.getPath("userData"), "bgm");
}

function getBuiltinBgmDir(): string {
  if (app.isPackaged) {
    return join(process.resourcesPath, "bgm");
  }
  return join(app.getAppPath(), "assets", "bgm");
}

function toPreviewUrl(source: BgmTrack["source"], fileName: string): string {
  const host = source === "builtin" ? "bgm-builtin" : "bgm";
  return `local-audio://${host}/${encodeURIComponent(fileName)}`;
}

async function scanDir(
  dir: string,
  source: BgmTrack["source"],
): Promise<BgmTrack[]> {
  if (!existsSync(dir)) {
    return [];
  }

  const fileNames = await readdir(dir).catch(() => [] as string[]);
  const tracks: BgmTrack[] = [];

  for (const fileName of fileNames) {
    if (!AUDIO_EXTENSIONS.has(extname(fileName).toLowerCase())) {
      continue;
    }

    const filePath = join(dir, fileName);
    const fileStat = await stat(filePath).catch(() => null);
    if (!fileStat?.isFile()) {
      continue;
    }

    tracks.push({
      id: `${source}:${fileName}`,
      name: basename(fileName, extname(fileName)),
      source,
      filePath,
      previewUrl: toPreviewUrl(source, fileName),
      size: fileStat.size,
    });
  }

  return tracks.sort((a, b) => a.name.localeCompare(b.name, "zh-CN"));
}

export async function listBgmTracks(): Promise<BgmTrack[]> {
  const [imported, builtin] = await Promise.all([
    scanDir(getUserBgmDir(), "imported"),
    scanDir(getBuiltinBgmDir(), "builtin"),
  ]);
  return [...imported, ...builtin];
}

/** 弹出文件选择框，把本地音频复制到用户音乐库 */
export async function importBgmTrack(): Promise<BgmTrack | null> {
  const result = await dialog.showOpenDialog({
    title: "选择背景音乐",
    properties: ["openFile"],
    filters: [
      { name: "音频文件", extensions: ["mp3", "m4a", "wav", "aac", "ogg", "flac"] },
    ],
  });

  if (result.canceled || !result.filePaths.length) {
    return null;
  }

  const sourcePath = result.filePaths[0];
  const dir = getUserBgmDir();
  await mkdir(dir, { recursive: true });

  let fileName = basename(sourcePath);
  if (existsSync(join(dir, fileName))) {
    const ext = extname(fileName);
    fileName = `${basename(fileName, ext)}-${Date.now()}${ext}`;
  }

  const targetPath = join(dir, fileName);
  await copyFile(sourcePath, targetPath);

  const fileStat = await stat(targetPath);
  return {
    id: `imported:${fileName}`,
    name: basename(fileName, extname(fileName)),
    source: "imported",
    filePath: targetPath,
    previewUrl: toPreviewUrl("imported", fileName),
    size: fileStat.size,
  };
}

/** 删除用户导入的曲目（内置曲目只读） */
export async function deleteBgmTrack(id: string): Promise<boolean> {
  if (!id.startsWith("imported:")) {
    return false;
  }

  const fileName = basename(id.slice("imported:".length));
  if (!fileName) {
    return false;
  }

  const filePath = join(getUserBgmDir(), fileName);
  if (!existsSync(filePath)) {
    return false;
  }

  await unlink(filePath);
  return true;
}
