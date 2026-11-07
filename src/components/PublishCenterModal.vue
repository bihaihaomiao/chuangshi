<script setup lang="ts">
/**
 * 发布中心：把当前成品一键整理成多平台可直接使用的发布素材包
 */
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import AppModal from '@/components/AppModal.vue'
import type {
  PublishPackageResult,
  PublishPlatformId,
  PublishPlatformPreset
} from '@/types/publish'

const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ close: [] }>()

const DRAFT_KEY = 'chuangshi.publish-draft'

const presets = ref<PublishPlatformPreset[]>([])
const selectedPlatforms = ref<PublishPlatformId[]>(['douyin', 'channels'])
const videoPath = ref('')
const coverPath = ref('')
const title = ref('')
const description = ref('')
const tagText = ref('')
const isBuilding = ref(false)
const result = ref<PublishPackageResult | null>(null)

const draft = reactive({ title: '', description: '', tags: '' })

const selectedPresetList = computed(() =>
  presets.value.filter((preset) => selectedPlatforms.value.includes(preset.id))
)

const canBuild = computed(
  () => Boolean(videoPath.value) && selectedPlatforms.value.length > 0
)

const videoName = computed(() => fileNameOf(videoPath.value))
const coverName = computed(() => fileNameOf(coverPath.value))

function fileNameOf(path: string): string {
  if (!path) return '未选择'
  return path.split(/[\\/]/).pop() || path
}

function togglePlatform(id: PublishPlatformId) {
  selectedPlatforms.value = selectedPlatforms.value.includes(id)
    ? selectedPlatforms.value.filter((item) => item !== id)
    : [...selectedPlatforms.value, id]
}

function loadDraft() {
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY)
    if (!raw) return
    const parsed = JSON.parse(raw) as Partial<typeof draft>
    if (typeof parsed.title === 'string') draft.title = parsed.title
    if (typeof parsed.description === 'string') draft.description = parsed.description
    if (typeof parsed.tags === 'string') draft.tags = parsed.tags
  } catch {
    // 忽略损坏的本地草稿
  }
  title.value = draft.title
  description.value = draft.description
  tagText.value = draft.tags
}

function saveDraft() {
  window.localStorage.setItem(
    DRAFT_KEY,
    JSON.stringify({
      title: title.value,
      description: description.value,
      tags: tagText.value
    })
  )
}

async function applyLatestExport() {
  const entries = await window.desktopApi.listTaskHistory()
  const latest = entries.find(
    (entry) =>
      entry.status === 'success' &&
      Boolean(entry.files.video || entry.files.sourceVideo)
  )
  if (!latest) return

  videoPath.value = latest.files.video || latest.files.sourceVideo || ''
  coverPath.value = latest.files.cover || ''
  if (!title.value.trim() && latest.title && latest.title !== '未命名作品') {
    title.value = latest.title
  }
}

async function pickVideo() {
  const path = await window.desktopApi.selectVideoFile()
  if (path) videoPath.value = path
}

async function pickCover() {
  const path = await window.desktopApi.selectImageFile()
  if (path) coverPath.value = path
}

async function build() {
  if (!canBuild.value) {
    ElMessage.warning('请先选择视频，并至少勾选一个平台')
    return
  }

  isBuilding.value = true
  result.value = null
  try {
    const packageResult = await window.desktopApi.buildPublishPackage({
      videoPath: videoPath.value,
      coverPath: coverPath.value || undefined,
      title: title.value.trim() || '未命名作品',
      description: description.value.trim(),
      tags: tagText.value
        .split(/[,，\s#]+/)
        .map((tag) => tag.trim())
        .filter(Boolean),
      platforms: selectedPlatforms.value
    })

    if (packageResult.canceled) return
    if (!packageResult.success) {
      ElMessage.error(packageResult.error || '生成发布包失败')
      return
    }

    saveDraft()
    result.value = packageResult
    ElMessage.success('发布包已生成')
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '生成发布包失败')
  } finally {
    isBuilding.value = false
  }
}

async function openResult() {
  if (result.value?.outputDir) {
    await window.desktopApi.openTaskPath(result.value.outputDir)
  }
}

watch(
  () => props.open,
  async (open) => {
    if (!open) return
    result.value = null
    presets.value = await window.desktopApi.getPublishPlatforms()
    loadDraft()
    await applyLatestExport()
  },
  { immediate: true }
)
</script>

<template>
  <AppModal
    :open="open"
    title="发布中心"
    subtitle="一次生成抖音 / 视频号 / 快手 / 小红书可直接使用的标题、正文、话题与素材包"
    wide
    @close="emit('close')"
  >
    <section class="pc-section">
      <h3 class="pc-label">1. 选择素材</h3>
      <div class="pc-source-row">
        <div class="pc-source">
          <span class="pc-source-name">视频</span>
          <span class="pc-source-path" :title="videoPath">{{ videoName }}</span>
          <button class="pc-mini-button" type="button" @click="pickVideo">选择视频</button>
        </div>
        <div class="pc-source">
          <span class="pc-source-name">封面</span>
          <span class="pc-source-path" :title="coverPath">{{ coverName }}</span>
          <button class="pc-mini-button" type="button" @click="pickCover">选择封面</button>
        </div>
      </div>
      <p class="pc-hint">默认带入最近一次导出的成品视频与封面，也可以手动选择。</p>
    </section>

    <section class="pc-section">
      <h3 class="pc-label">2. 选择平台</h3>
      <div class="pc-platforms">
        <button
          v-for="preset in presets"
          :key="preset.id"
          class="pc-platform"
          :class="{ active: selectedPlatforms.includes(preset.id) }"
          type="button"
          @click="togglePlatform(preset.id)"
        >
          {{ preset.name }}
        </button>
      </div>
      <ul v-if="selectedPresetList.length" class="pc-preset-tips">
        <li v-for="preset in selectedPresetList" :key="preset.id">
          <strong>{{ preset.name }}</strong>
          标题建议 {{ preset.titleLimit }} 字内 · {{ preset.coverRatio }}
        </li>
      </ul>
    </section>

    <section class="pc-section">
      <h3 class="pc-label">3. 填写发布文案</h3>

      <label class="pc-field">
        <span class="pc-field-label">
          标题
          <span class="pc-counter">{{ title.length }}/{{ selectedPresetList.length ? Math.min(...selectedPresetList.map((item) => item.titleLimit)) : 55 }}</span>
        </span>
        <input
          v-model="title"
          class="pc-input"
          type="text"
          placeholder="一句话说清结果或冲突，例如：3 个动作让口播完播率翻倍"
        />
      </label>

      <label class="pc-field">
        <span class="pc-field-label">正文 / 描述</span>
        <textarea
          v-model="description"
          class="pc-input pc-textarea"
          rows="4"
          placeholder="补充背景、步骤或互动问题；各平台会自动按字数上限截断"
        ></textarea>
      </label>

      <label class="pc-field">
        <span class="pc-field-label">话题标签</span>
        <input
          v-model="tagText"
          class="pc-input"
          type="text"
          placeholder="用空格或逗号分隔，例如：口播 短视频 自媒体"
        />
      </label>
    </section>

    <div class="pc-actions">
      <button
        class="pc-build-button"
        type="button"
        :disabled="!canBuild || isBuilding"
        @click="build"
      >
        {{ isBuilding ? '生成中…' : '生成发布包' }}
      </button>
      <span class="pc-actions-hint">生成后会按平台分别输出发布信息与素材</span>
    </div>

    <div v-if="result?.success" class="pc-result">
      <p class="pc-result-title">✓ 发布包已生成</p>
      <p class="pc-result-path" :title="result.outputDir">{{ result.outputDir }}</p>
      <div class="pc-result-actions">
        <button class="pc-mini-button" type="button" @click="openResult">打开文件夹</button>
      </div>
    </div>
  </AppModal>
</template>

<style scoped>
.pc-section {
  display: grid;
  gap: 10px;
  padding-bottom: 16px;
  margin-bottom: 16px;
  border-bottom: 1px dashed #e2eaf3;
}

.pc-section:last-of-type {
  border-bottom: none;
  margin-bottom: 8px;
}

.pc-label {
  margin: 0;
  color: #1e293b;
  font-size: 13px;
  font-weight: 800;
}

.pc-source-row {
  display: grid;
  gap: 8px;
}

.pc-source {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  border: 1px solid #e3ecf5;
  border-radius: 9px;
  background: #ffffff;
}

.pc-source-name {
  flex: 0 0 auto;
  color: #64748b;
  font-size: 12px;
}

.pc-source-path {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: #334155;
  font-size: 12px;
}

.pc-mini-button {
  flex: 0 0 auto;
  height: 28px;
  padding: 0 10px;
  border: 1px solid #c7d5e7;
  border-radius: 7px;
  color: #2a6f97;
  background: #f4f9fd;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}

.pc-mini-button:hover {
  border-color: #2a6f97;
  background: #e8f3fb;
}

.pc-hint {
  margin: 0;
  color: #7b8794;
  font-size: 12px;
}

.pc-platforms {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.pc-platform {
  height: 34px;
  padding: 0 16px;
  border: 1px solid #d7e2ee;
  border-radius: 999px;
  color: #475569;
  background: #ffffff;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
}

.pc-platform.active {
  border-color: #2a6f97;
  color: #ffffff;
  background: linear-gradient(135deg, #2a6f97 0%, #3c8c72 100%);
}

.pc-preset-tips {
  margin: 0;
  padding-left: 18px;
  color: #64748b;
  font-size: 12px;
  line-height: 1.8;
}

.pc-preset-tips strong {
  margin-right: 6px;
  color: #334155;
}

.pc-field {
  display: grid;
  gap: 6px;
}

.pc-field-label {
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: #475569;
  font-size: 12px;
  font-weight: 700;
}

.pc-counter {
  color: #94a3b8;
  font-weight: 400;
}

.pc-input {
  width: 100%;
  padding: 9px 11px;
  border: 1px solid #d7e2ee;
  border-radius: 8px;
  color: #1e293b;
  background: #ffffff;
  font-size: 13px;
  font-family: inherit;
  outline: none;
}

.pc-input:focus {
  border-color: #2a6f97;
  box-shadow: 0 0 0 2px rgba(42, 111, 151, 0.12);
}

.pc-textarea {
  resize: vertical;
  line-height: 1.6;
}

.pc-actions {
  display: flex;
  align-items: center;
  gap: 14px;
}

.pc-build-button {
  height: 40px;
  padding: 0 24px;
  border: none;
  border-radius: 9px;
  color: #ffffff;
  background: linear-gradient(135deg, #2a6f97 0%, #3c8c72 100%);
  font-size: 14px;
  font-weight: 800;
  cursor: pointer;
  box-shadow: 0 8px 20px rgba(42, 111, 151, 0.2);
}

.pc-build-button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
  box-shadow: none;
}

.pc-actions-hint {
  color: #7b8794;
  font-size: 12px;
}

.pc-result {
  margin-top: 16px;
  padding: 14px;
  border: 1px solid #bfe6d2;
  border-radius: 10px;
  background: #f4fbf7;
}

.pc-result-title {
  margin: 0 0 6px;
  color: #1f7a4d;
  font-size: 13px;
  font-weight: 800;
}

.pc-result-path {
  margin: 0 0 10px;
  color: #475569;
  font-size: 12px;
  word-break: break-all;
}

.pc-result-actions {
  display: flex;
  gap: 8px;
}
</style>
