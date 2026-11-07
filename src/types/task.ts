/** 一次导出任务产出的文件（均为绝对路径） */
export interface TaskFiles {
  sourceVideo?: string
  video?: string
  cover?: string
}

/** 导出任务历史记录 */
export interface TaskHistoryEntry {
  id: string
  createdAt: string
  status: 'success' | 'failed'
  title: string
  outputDir: string
  files: TaskFiles
  durationMs: number
  error?: string
}

export interface UpdateCheckResult {
  /** 是否配置了更新源 */
  configured: boolean
  currentVersion: string
  latestVersion?: string
  hasUpdate?: boolean
  url?: string
  notes?: string
  error?: string
}
