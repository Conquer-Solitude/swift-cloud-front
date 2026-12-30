<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from "vue";
import type { useFilePreview } from "../composables/useFilePreview";
import type { FileItem } from "../types";
import { formatBytes } from "../utils/format";
import PdfPreview from "./PdfPreview.vue";
import TextPreview from "./TextPreview.vue";

const props = defineProps<{
  preview: ReturnType<typeof useFilePreview>["preview"];
  imageIndex: number;
  imageCount: number;
}>();
const emit = defineEmits<{
  close: [];
  download: [file: FileItem];
  changeImage: [step: number];
}>();
const zoom = ref(100);
const angle = ref(0);
const failure = ref("");
const media = ref<HTMLMediaElement>();
const image = ref<HTMLImageElement>();
const error = computed(() => props.preview.error || failure.value);
function reset() {
  if (media.value) {
    media.value.pause();
    media.value.removeAttribute("src");
    media.value.load();
  }
  image.value?.removeAttribute("src");
  zoom.value = 100;
  angle.value = 0;
  failure.value = "";
}
watch(() => props.preview.file, reset, { flush: "sync" });
onBeforeUnmount(reset);
function failed(event: Event) {
  if ((event.target as HTMLElement).isConnected) failure.value = "无法预览，请检查文件格式、权限或浏览器解码支持";
}
</script>

<template>
  <el-dialog :model-value="preview.visible" :title="`在线预览 - ${preview.file?.name || ''}`"
    width="1040px" top="4vh" destroy-on-close @close="emit('close')">
    <div v-if="preview.file" class="preview-body" v-loading="preview.loading" :key="preview.file.id">
      <el-alert v-if="error" :title="error" type="warning" :closable="false" show-icon />
      <template v-else-if="!preview.loading">
        <PdfPreview v-if="preview.kind === 'pdf'" :file="preview.file" @failed="failure = $event" />
        <TextPreview v-else-if="preview.kind === 'text'" :name="preview.file.name" :text="preview.text" :truncated="preview.truncated" />
        <template v-else-if="preview.kind === 'image'">
          <div class="tools">
            <el-button :disabled="imageIndex <= 0" @click="emit('changeImage', -1)">上一张</el-button>
            <span>{{ imageIndex + 1 }} / {{ imageCount }}</span>
            <el-button :disabled="imageIndex + 1 >= imageCount" @click="emit('changeImage', 1)">下一张</el-button>
            <el-button :disabled="zoom <= 25" @click="zoom -= 25">缩小</el-button>
            <span>{{ zoom }}%</span>
            <el-button :disabled="zoom >= 400" @click="zoom += 25">放大</el-button>
            <el-button @click="angle = (angle + 90) % 360">旋转</el-button>
            <el-button @click="zoom = 100; angle = 0">还原</el-button>
          </div>
          <div class="photo">
            <div :style="{ width: `${Math.max(100,zoom)}%`, height: `${Math.max(100,zoom)}%` }">
              <img ref="image" class="preview-image" :src="preview.url" :alt="preview.file.name" @error="failed"
                :style="{ transform: `rotate(${angle}deg) scale(${zoom / 100})` }" />
            </div>
          </div>
        </template>
        <video v-else-if="preview.kind === 'video'" ref="media" :src="preview.url" preload="metadata" controls playsinline @error="failed" />
        <audio v-else-if="preview.kind === 'audio'" ref="media" :src="preview.url" preload="metadata" controls @error="failed" />
      </template>
    </div>
    <template #footer>
      <span v-if="preview.file" class="meta">{{ formatBytes(preview.file.size) }}</span>
      <el-button @click="emit('close')">关闭</el-button>
      <el-button v-if="preview.file" type="primary" @click="emit('download', preview.file)">下载文件</el-button>
    </template>
  </el-dialog>
</template>

<style scoped>
.preview-body { min-height: 200px; background: #f3f6fa; border-radius: 10px; overflow: hidden; }
.preview-body :deep(.tools) { display: flex; gap: 10px; align-items: center; justify-content: center; flex-wrap: wrap; padding: 10px; background: #edf3f6; }
.preview-body :deep(.tools .el-button) { margin: 0; }
.preview-body :deep(.tools span) { font-size: 14px; font-variant-numeric: tabular-nums; }
.photo { height: 58vh; overflow: auto; }
.photo > div { display: grid; place-items: center; }
.preview-image { max-width: min(90vw,970px); max-height: 56vh; object-fit: contain; }
video, audio { display: block; width: 100%; max-height: 62vh; margin: auto; }
audio { width: 90%; margin-top: 72px; }
.meta { margin-right: 12px; color: #617289; font-size: 13px; }
</style>
