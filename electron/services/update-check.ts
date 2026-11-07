/**
 * 轻量更新检查
 *
 * 读取 userData/update-config.json（或环境变量 SUPER_AGENT_UPDATE_FEED）中的
 * feedUrl，拉取 { version, url, notes } 并与当前版本比较。
 * 未配置更新源时直接返回 configured=false，不发起任何网络请求。
 */

import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";

export interface UpdateFeed {
  version: string;
  url?: string;
  notes?: string;
}

export interface UpdateCheckResult {
  configured: boolean;
  currentVersion: string;
  latestVersion?: string;
  hasUpdate?: boolean;
  url?: string;
  notes?: string;
  error?: string;
}

export async function readUpdateFeedUrl(
  configPath: string,
): Promise<string | null> {
  const envUrl = process.env.SUPER_AGENT_UPDATE_FEED?.trim();
  if (envUrl) {
    return envUrl;
  }

  if (!existsSync(configPath)) {
    return null;
  }

  try {
    const raw = await readFile(configPath, "utf8");
    const parsed = JSON.parse(raw) as { feedUrl?: string };
    return parsed.feedUrl?.trim() || null;
  } catch {
    return null;
  }
}

function compareVersions(a: string, b: string): number {
  const normalize = (value: string) =>
    value
      .replace(/^v/i, "")
      .split(/[.-]/)
      .map((part) => Number.parseInt(part, 10))
      .map((part) => (Number.isNaN(part) ? 0 : part));

  const left = normalize(a);
  const right = normalize(b);
  const length = Math.max(left.length, right.length);

  for (let index = 0; index < length; index += 1) {
    const diff = (left[index] ?? 0) - (right[index] ?? 0);
    if (diff !== 0) {
      return diff > 0 ? 1 : -1;
    }
  }

  return 0;
}

export async function checkForUpdate(
  feedUrl: string | null,
  currentVersion: string,
): Promise<UpdateCheckResult> {
  if (!feedUrl) {
    return { configured: false, currentVersion };
  }

  try {
    const response = await fetch(feedUrl, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) {
      return {
        configured: true,
        currentVersion,
        error: `更新源返回 ${response.status}`,
      };
    }

    const feed = (await response.json()) as UpdateFeed;
    if (!feed.version) {
      return {
        configured: true,
        currentVersion,
        error: "更新源缺少 version 字段",
      };
    }

    return {
      configured: true,
      currentVersion,
      latestVersion: feed.version,
      hasUpdate: compareVersions(feed.version, currentVersion) > 0,
      url: feed.url,
      notes: feed.notes,
    };
  } catch (error) {
    return {
      configured: true,
      currentVersion,
      error: error instanceof Error ? error.message : "检查更新失败",
    };
  }
}
