/**
 * 导出任务历史
 *
 * 每次「一键导出」结束后写入一条记录，供任务中心查看、定位产物和回溯失败原因。
 * 历史文件保存在 userData/task-history.json，最多保留 100 条。
 */

import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

const MAX_ENTRIES = 100;

export interface TaskFiles {
  sourceVideo?: string;
  video?: string;
  cover?: string;
}

export interface TaskHistoryEntry {
  id: string;
  createdAt: string;
  status: "success" | "failed";
  title: string;
  outputDir: string;
  files: TaskFiles;
  durationMs: number;
  error?: string;
}

export async function readTaskHistory(
  filePath: string,
): Promise<TaskHistoryEntry[]> {
  if (!existsSync(filePath)) {
    return [];
  }

  try {
    const raw = await readFile(filePath, "utf8");
    const parsed = JSON.parse(raw) as { entries?: TaskHistoryEntry[] };
    if (!Array.isArray(parsed.entries)) {
      return [];
    }
    return parsed.entries;
  } catch {
    return [];
  }
}

async function writeTaskHistory(
  filePath: string,
  entries: TaskHistoryEntry[],
): Promise<void> {
  await mkdir(dirname(filePath), { recursive: true });
  await writeFile(
    filePath,
    JSON.stringify({ entries: entries.slice(0, MAX_ENTRIES) }, null, 2),
    "utf8",
  );
}

export async function appendTaskHistory(
  filePath: string,
  entry: TaskHistoryEntry,
): Promise<TaskHistoryEntry[]> {
  const entries = await readTaskHistory(filePath);
  const next = [entry, ...entries].slice(0, MAX_ENTRIES);
  await writeTaskHistory(filePath, next);
  return next;
}

export async function removeTaskHistory(
  filePath: string,
  id: string,
): Promise<TaskHistoryEntry[]> {
  const entries = await readTaskHistory(filePath);
  const next = entries.filter((entry) => entry.id !== id);
  await writeTaskHistory(filePath, next);
  return next;
}

export async function clearTaskHistory(filePath: string): Promise<void> {
  await writeTaskHistory(filePath, []);
}
