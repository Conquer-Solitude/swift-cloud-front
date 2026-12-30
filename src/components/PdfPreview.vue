<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import type { PDFDocumentLoadingTask, PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import worker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { previewBytes } from "../api/files";
import type { FileItem } from "../types";

const { file } = defineProps<{ file: FileItem }>();
const emit = defineEmits<{ failed: [reason: string] }>();
const page = ref(1), pages = ref(0), zoom = ref(100), busy = ref(true);
const canvas = ref<HTMLCanvasElement>();
const viewport = ref<HTMLElement>();
const controller = new AbortController();
const { signal } = controller;
const chunkSize = 32 * 1024;
let loading: PDFDocumentLoadingTask | undefined;
let pdf: PDFDocumentProxy | undefined;
let rendering: RenderTask | undefined;
let revision = 0;

function fail(message = "PDF 无法显示，请检查文件是否损坏或受密码保护") {
  if (!signal.aborted) emit("failed", message);
}

async function render(number: number, scale = zoom.value) {
  if (!pdf || !viewport.value || !canvas.value) return;
  const request = ++revision;
  rendering?.cancel();
  busy.value = true;
  page.value = Math.min(pages.value, Math.max(1, Math.trunc(number) || 1));
  zoom.value = scale;
  try {
    const sheet = await pdf.getPage(page.value);
    if (request !== revision || signal.aborted) return;
    const area = viewport.value;
    const target = canvas.value;
    const original = sheet.getViewport({ scale: 1 });
    const fit = Math.min(1.4, (area.clientWidth - 32) / original.width);
    const view = sheet.getViewport({ scale: Math.max(0.1, fit) * scale / 100 });
    const ratio = Math.min(devicePixelRatio, 2, Math.sqrt(12_000_000 / (view.width * view.height)),
      8192 / Math.max(view.width, view.height));
    target.width = Math.ceil(view.width * ratio);
    target.height = Math.ceil(view.height * ratio);
    target.style.width = `${view.width}px`;
    target.style.height = `${view.height}px`;
    area.scrollTo(0, 0);
    rendering = sheet.render({ canvas: target, viewport: view, transform: [ratio, 0, 0, ratio, 0, 0] });
    await rendering.promise;
    sheet.cleanup();
    if (request === revision) busy.value = false;
  } catch {
    if (request === revision) fail();
  }
}

onMounted(async () => {
  try {
    if (!file.size) return fail();
    const first = await previewBytes(file, 0, Math.min(file.size, chunkSize), "application/pdf", signal);
    if (new TextDecoder().decode(first.subarray(0, 5)) !== "%PDF-") return fail("文件不是有效的 PDF，无法预览");
    const lib = await import("pdfjs-dist");
    if (signal.aborted) return;
    lib.GlobalWorkerOptions.workerSrc = worker;
    class FileRange extends lib.PDFDataRangeTransport {
      requestDataRange(begin: number, end: number) {
        previewBytes(file, begin, end, "application/pdf", signal).then(bytes => {
          if (!signal.aborted) this.onDataRange(begin, bytes);
        }).catch(error => fail(error instanceof TypeError ? "PDF 分段读取失败" : error.message));
      }
      abort() { controller.abort(); }
    }
    // 显式 Range 传输避免先发起完整 GET，只绘制当前页，不启动脚本或表单。
    loading = lib.getDocument({
      range: new FileRange(file.size, first, true), rangeChunkSize: chunkSize,
      disableStream: true, disableAutoFetch: true, enableXfa: false,
      cMapUrl: "/pdfjs/cmaps/", standardFontDataUrl: "/pdfjs/standard_fonts/", wasmUrl: "/pdfjs/wasm/",
    });
    pdf = await loading.promise;
    if (signal.aborted) return;
    pages.value = pdf.numPages;
    await render(1);
  } catch (error) {
    fail(!loading && error instanceof Error && !(error instanceof TypeError) ? error.message : undefined);
  }
});
onBeforeUnmount(() => {
  revision++;
  controller.abort();
  rendering?.cancel();
  void loading?.destroy().catch(() => {});
});
</script>

<template>
  <div class="tools">
    <el-button :disabled="page <= 1" @click="render(page - 1)">上一页</el-button>
    <label>第 <input aria-label="跳至页码" type="number" min="1" :max="pages" :value="page" :disabled="!pages"
      @change="render(($event.target as HTMLInputElement).valueAsNumber)" /> / {{ pages }} 页</label>
    <el-button :disabled="page >= pages" @click="render(page + 1)">下一页</el-button>
    <el-button :disabled="!pages || zoom <= 50" @click="render(page, zoom - 25)">缩小</el-button>
    <span>{{ zoom }}%</span>
    <el-button :disabled="!pages || zoom >= 250" @click="render(page, zoom + 25)">放大</el-button>
  </div>
  <div ref="viewport" class="pdf-area" v-loading="busy">
    <canvas ref="canvas" :data-page="busy ? undefined : page" :aria-label="`第 ${page} 页`" />
  </div>
</template>

<style scoped>
.pdf-area { height: 60vh; overflow: auto; padding: 12px; background: #dee5eb; }
canvas { display: block; margin: auto; background: white; box-shadow: 0 1px 6px #34495e33; }
input { width: 64px; padding: 5px; border: 1px solid #bccbd9; border-radius: 5px; text-align: center; }
</style>
