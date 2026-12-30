<script setup lang="ts">
import { formatShareTime, localLink, type LinkInfo } from "../../utils/share";
const visible = defineModel<boolean>({ required: true });
defineProps<{ createdLink: LinkInfo | null }>();
const emit = defineEmits<{ (e: "copy", link: LinkInfo, includeCode?: boolean): void }>();
</script>

<template>
  <el-dialog v-if="createdLink" v-model="visible" title="分享链接已创建" width="510px" :close-on-click-modal="false">
    <div class="link-box">
      <span>分享链接</span>
      <a class="share-link" :href="createdLink.url" target="_blank" rel="noopener noreferrer">{{ createdLink.url }}</a>
      <div class="code">提取码 <strong class="share-code">{{ createdLink.code }}</strong></div>
    </div>
    <p class="hint">有效期至 {{ formatShareTime(createdLink.expiresAt) }}。请及时复制保存，刷新或退出后无法再次查看凭证。</p>
    <p v-if="localLink(createdLink.url)" class="local-warning">localhost 仅本机可用。跨设备分享请配置接收者可访问的前端站点地址。</p>
    <template #footer>
      <el-button @click="emit('copy', createdLink, false)">仅复制链接</el-button>
      <el-button type="primary" @click="emit('copy', createdLink)">复制链接和提取码</el-button>
    </template>
  </el-dialog>
</template>

<style scoped>
.link-box { display: grid; gap: 10px; padding: 18px; border: 1px solid var(--line); background: #f6fafb; border-radius: 14px; color: var(--muted); margin-bottom: 12px; }
.share-link { color: var(--el-color-primary); font: 14px/1.65 monospace; overflow-wrap: anywhere; }
.code { border-top: 1px solid var(--line); padding-top: 14px; display: flex; align-items: center; gap: 16px; }
.share-code { font: bold 22px monospace; letter-spacing: .15em; color: var(--el-text-color-primary); }
</style>

