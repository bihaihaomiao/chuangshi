<script setup lang="ts">
/**
 * 任务中心：查看历史导出记录、定位产物、清理记录
 */
import { ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import AppModal from '@/components/AppModal.vue'
import type { TaskHistoryEntry } from '@/types/task'

const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ close: [] }>()

const entries = ref<TaskHistoryEntry[]>([])
const isLoading = ref(false)

function formatTime(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString('zh-CN', { hour12: false })
}

function formatDuration(ms: number): string {
  if (!ms || ms < 0) return '-'
  const seconds = Math.round(ms / 1000)
  if (seconds < 60) return `${seconds}s`
  return `${Math.floor(seconds / 60)}m${seconds % 60}s`
}

async function load() {
  isLoading.value = true
  try {
    entries.value = await window.desktopApi.listTaskHistory()
  } finally {
    isLoading.value = false
  }
}

async function openPath(targetPath?: string) {
  if (!targetPath) return
  const ok = await window.desktopApi.openTaskPath(targetPath)
  if (!ok) ElMessage.warning('打开目录失败，路径可能已被移动')
}

async function removeEntry(entry: TaskHistoryEntry) {
  entries.value = await window.desktopApi.removeTaskHistoryEntry(entry.id)
}

async function clearAll() {
  try {
    await ElMessageBox.confirm('清空后仅删除记录，不会删除已导出的文件。', '清空导出记录', {
      confirmButtonText: '清空',
      cancelButtonText: '取消',
      type: 'warning'
    })
  } catch {
    return
  }
  await window.desktopApi.clearTaskHistory()
  entries.value = []
  ElMessage.success('已清空导出记录')
}

watch(
  () => props.open,
  (open) => {
    if (open) void load()
  },
  { immediate: true }
)
</script>

<template>
  <AppModal
    :open="open"
    title="任务中心"
    subtitle="每次导出的产物都会记录在这里，可快速定位成品、封面和失败原因"
    wide
    @close="emit('close')"
  >
    <template #header-actions>
      <button
        v-if="entries.length"
        class="tc-text-button"
        type="button"
        @click="clearAll"
      >
        清空记录
      </button>
    </template>

    <div v-if="isLoading" class="tc-empty">正在读取导出记录…</div>

    <div v-else-if="!entries.length" class="tc-empty">
      <p class="tc-empty-title">还没有导出记录</p>
      <p class="tc-empty-desc">在第七步点击「一键导出」后，记录会自动出现在这里。</p>
    </div>

    <ul v-else class="tc-list">
      <li v-for="entry in entries" :key="entry.id" class="tc-item">
        <div class="tc-item-main">
          <div class="tc-item-head">
            <span class="tc-status" :class="entry.status">
              {{ entry.status === 'success' ? '导出成功' : '导出失败' }}
            </span>
            <span class="tc-title">{{ entry.title }}</span>
          </div>
          <p class="tc-meta">
            {{ formatTime(entry.createdAt) }} · 耗时 {{ formatDuration(entry.durationMs) }}
          </p>
          <p v-if="entry.error" class="tc-error">{{ entry.error }}</p>
          <div class="tc-files">
            <span v-if="entry.files.sourceVideo" class="tc-file">原视频</span>
            <span v-if="entry.files.video" class="tc-file">成品视频</span>
            <span v-if="entry.files.cover" class="tc-file">封面</span>
          </div>
        </div>

        <div class="tc-item-actions">
          <button
            class="tc-action"
            type="button"
            :disabled="!entry.outputDir"
            @click="openPath(entry.outputDir)"
          >
            打开目录
          </button>
          <button class="tc-action ghost" type="button" @click="removeEntry(entry)">
            删除记录
          </button>
        </div>
      </li>
    </ul>
  </AppModal>
</template>

<style scoped>
.tc-text-button {
  border: none;
  background: transparent;
  color: #64748b;
  font-size: 12px;
  cursor: pointer;
  padding: 6px 4px;
}

.tc-text-button:hover {
  color: #b45309;
}

.tc-empty {
  padding: 42px 12px;
  text-align: center;
  color: #7b8794;
  font-size: 13px;
}

.tc-empty-title {
  margin: 0 0 6px;
  color: #334155;
  font-size: 15px;
  font-weight: 700;
}

.tc-empty-desc {
  margin: 0;
}

.tc-list {
  display: grid;
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.tc-item {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
  padding: 14px;
  border: 1px solid #e3ecf5;
  border-radius: 12px;
  background: #ffffff;
}

.tc-item-main {
  min-width: 0;
  display: grid;
  gap: 6px;
}

.tc-item-head {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.tc-status {
  flex: 0 0 auto;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 700;
}

.tc-status.success {
  color: #1f7a4d;
  background: #e7f6ee;
}

.tc-status.failed {
  color: #b42318;
  background: #fdecec;
}

.tc-title {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: #1e293b;
  font-size: 14px;
  font-weight: 700;
}

.tc-meta {
  margin: 0;
  color: #7b8794;
  font-size: 12px;
}

.tc-error {
  margin: 0;
  color: #b42318;
  font-size: 12px;
  line-height: 1.5;
  word-break: break-all;
}

.tc-files {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.tc-file {
  padding: 2px 8px;
  border: 1px solid #dbe7f2;
  border-radius: 999px;
  color: #475569;
  background: #f5f9fd;
  font-size: 11px;
}

.tc-item-actions {
  flex: 0 0 auto;
  display: grid;
  gap: 8px;
}

.tc-action {
  min-width: 84px;
  height: 30px;
  padding: 0 12px;
  border: 1px solid #c7d5e7;
  border-radius: 7px;
  color: #2a6f97;
  background: #f4f9fd;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}

.tc-action:hover:not(:disabled) {
  border-color: #2a6f97;
  background: #e8f3fb;
}

.tc-action.ghost {
  border-color: #e5e7eb;
  color: #64748b;
  background: #ffffff;
}

.tc-action.ghost:hover:not(:disabled) {
  border-color: #f0b5b0;
  color: #b42318;
  background: #fff7f6;
}

.tc-action:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
</style>
