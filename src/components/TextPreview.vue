<script setup lang="ts">
import { onMounted, ref } from "vue";
import { extension } from "../composables/useFilePreview";
const props = defineProps<{ name: string; text: string; truncated: boolean }>();
const markup = ref("");
onMounted(async () => {
  const ext = extension(props.name);
  if (["txt", "csv", "log", "conf"].includes(ext) || props.text.length > 100_000) return;
  try {
    const { highlight } = await import("../utils/highlight");
    markup.value = highlight(props.text, ext);
  } catch { /* 高亮不可用时保持纯文本 */ }
});
</script>
<template>
  <el-alert v-if="truncated" title="仅显示前 2 MiB，内容已截断。请下载查看全文。" type="warning" :closable="false" />
  <!-- 仅高亮器转义后的结果进入 HTML，原始代码、Markdown 和标记始终按文本展示。 -->
  <pre class="preview-text"><code v-if="markup" class="hljs" v-html="markup"></code><code v-else>{{ text || '（空文件）' }}</code></pre>
</template>
<style scoped>
.preview-text { margin: 0; padding: 18px; white-space: pre-wrap; overflow-wrap: anywhere; overflow: auto;
  max-height: 58vh; min-height: 180px; font: 14px/1.7 Consolas, monospace; color: #23354b; background: #fff; }
.preview-text code { padding: 0; }
</style>
