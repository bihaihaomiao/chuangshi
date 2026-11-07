<script setup lang="ts">
/**
 * 通用弹层：任务中心 / 发布中心共用
 */
defineProps<{
  open: boolean
  title: string
  subtitle?: string
  wide?: boolean
}>()

const emit = defineEmits<{ close: [] }>()
</script>

<template>
  <teleport to="body">
    <transition name="app-modal-fade">
      <div v-if="open" class="app-modal-backdrop" @click.self="emit('close')">
        <section
          class="app-modal-panel"
          :class="{ wide }"
          role="dialog"
          aria-modal="true"
          :aria-label="title"
        >
          <header class="app-modal-header">
            <div class="app-modal-heading">
              <h2 class="app-modal-title">{{ title }}</h2>
              <p v-if="subtitle" class="app-modal-subtitle">{{ subtitle }}</p>
            </div>
            <div class="app-modal-head-actions">
              <slot name="header-actions"></slot>
              <button
                class="app-modal-close"
                type="button"
                aria-label="关闭"
                @click="emit('close')"
              >
                ×
              </button>
            </div>
          </header>

          <div class="app-modal-body">
            <slot></slot>
          </div>
        </section>
      </div>
    </transition>
  </teleport>
</template>

<style scoped>
.app-modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 3200;
  display: grid;
  place-items: center;
  padding: 24px;
  background: rgba(14, 24, 36, 0.48);
  backdrop-filter: blur(3px);
}

.app-modal-panel {
  width: min(680px, 100%);
  max-height: calc(100vh - 48px);
  display: flex;
  flex-direction: column;
  border: 1px solid rgba(42, 111, 151, 0.16);
  border-radius: 16px;
  background: linear-gradient(180deg, #ffffff 0%, #f7fafd 100%);
  box-shadow: 0 24px 70px rgba(15, 35, 55, 0.28);
  overflow: hidden;
}

.app-modal-panel.wide {
  width: min(860px, 100%);
}

.app-modal-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 20px 22px 14px;
  border-bottom: 1px solid #e3ecf5;
}

.app-modal-heading {
  min-width: 0;
}

.app-modal-title {
  margin: 0;
  color: #121924;
  font-size: 19px;
  font-weight: 800;
}

.app-modal-subtitle {
  margin: 6px 0 0;
  color: #64748b;
  font-size: 12px;
  line-height: 1.6;
}

.app-modal-head-actions {
  display: inline-flex;
  align-items: center;
  gap: 10px;
}

.app-modal-close {
  width: 30px;
  height: 30px;
  display: grid;
  place-items: center;
  border: 1px solid transparent;
  border-radius: 8px;
  color: #64748b;
  background: transparent;
  font-size: 22px;
  line-height: 1;
  cursor: pointer;
}

.app-modal-close:hover {
  color: #1e3a4f;
  background: #eef4fa;
}

.app-modal-body {
  padding: 18px 22px 22px;
  overflow: auto;
}

.app-modal-fade-enter-active,
.app-modal-fade-leave-active {
  transition: opacity 0.18s ease;
}

.app-modal-fade-enter-from,
.app-modal-fade-leave-to {
  opacity: 0;
}
</style>
