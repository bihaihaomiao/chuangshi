/**
 * 背景音乐选择与混音参数
 *
 * 曲目列表来自主进程（用户导入 + 内置），参数写入 localStorage，
 * 导出时随 videoPayload.bgm 传给渲染服务。
 */

import { computed, ref, watch } from 'vue'
import type { BgmTrack } from '@/types/bgm'

const STORAGE_KEY = 'chuangshi.bgm-settings'

const tracks = ref<BgmTrack[]>([])
const selectedTrackId = ref('')
const volume = ref(0.25)
const loop = ref(true)
const fadeOut = ref(2)
const originalVolume = ref(1)
const isLoading = ref(false)

const currentTrack = computed(
  () => tracks.value.find((track) => track.id === selectedTrackId.value) ?? null
)

let initialized = false

function readSettings() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return
    const parsed = JSON.parse(raw) as Partial<{
      trackId: string
      volume: number
      loop: boolean
      fadeOut: number
      originalVolume: number
    }>
    if (typeof parsed.trackId === 'string') selectedTrackId.value = parsed.trackId
    if (typeof parsed.volume === 'number') volume.value = parsed.volume
    if (typeof parsed.loop === 'boolean') loop.value = parsed.loop
    if (typeof parsed.fadeOut === 'number') fadeOut.value = parsed.fadeOut
    if (typeof parsed.originalVolume === 'number') {
      originalVolume.value = parsed.originalVolume
    }
  } catch {
    // 忽略损坏的本地配置
  }
}

function persistSettings() {
  window.localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      trackId: selectedTrackId.value,
      volume: volume.value,
      loop: loop.value,
      fadeOut: fadeOut.value,
      originalVolume: originalVolume.value
    })
  )
}

async function refresh() {
  isLoading.value = true
  try {
    tracks.value = await window.desktopApi.listBgmTracks()
    // 之前选择的曲目已不存在（被删除）时回退到无背景音乐
    if (
      selectedTrackId.value &&
      !tracks.value.some((track) => track.id === selectedTrackId.value)
    ) {
      selectedTrackId.value = ''
    }
  } finally {
    isLoading.value = false
  }
}

async function importTrack() {
  const track = await window.desktopApi.importBgmTrack()
  if (!track) return null
  await refresh()
  selectedTrackId.value = track.id
  return track
}

async function deleteTrack(track: BgmTrack) {
  if (track.source !== 'imported') return false
  const removed = await window.desktopApi.deleteBgmTrack(track.id)
  if (removed) {
    await refresh()
  }
  return removed
}

function ensureInitialized() {
  if (initialized) return
  initialized = true
  readSettings()
  watch(
    [selectedTrackId, volume, loop, fadeOut, originalVolume],
    persistSettings
  )
  void refresh()
}

export function useBgm() {
  ensureInitialized()

  return {
    tracks,
    selectedTrackId,
    volume,
    loop,
    fadeOut,
    originalVolume,
    isLoading,
    currentTrack,
    refresh,
    importTrack,
    deleteTrack
  }
}
