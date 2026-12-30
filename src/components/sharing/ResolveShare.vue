<script setup lang="ts">
import type { ShareItem } from "../../types";
import { formatShareSize, formatShareTime, getShareId } from "../../utils/share";

defineProps<{
  form: { token: string; code: string };
  resolving: boolean;
  resolvedShare: ShareItem | null;
}>();
const emit = defineEmits<{
  (e: "resolve" | "reset"): void;
  (e: "download", id: string, name?: string): void;
  (e: "save", item: ShareItem): void;
}>();
</script>

<template>
  <div class="resolve-box">
    <el-form :model="form" :disabled="resolving" label-position="top" size="large" @submit.prevent="emit('resolve')">
      <el-form-item label="分享链接或令牌">
        <el-input v-model="form.token" class="share-input" placeholder="粘贴完整链接或裸令牌" clearable />
      </el-form-item>
      <el-form-item label="提取码">
        <el-input v-model="form.code" class="share-input" inputmode="numeric" :maxlength="6" placeholder="请输入 6 位提取码" clearable />
      </el-form-item>
      <el-button type="primary" native-type="submit" :loading="resolving">提取文件</el-button>
      <el-button @click="emit('reset')">清空</el-button>
    </el-form>
    <article v-if="resolvedShare" class="resolved-card" aria-live="polite">
      <strong>{{ resolvedShare.name }}</strong>
      <p class="hint">{{ formatShareSize(resolvedShare.size) }} · 可访问至 {{ formatShareTime(resolvedShare.authorizedUntil) }}</p>
      <el-button type="primary" @click="emit('download', getShareId(resolvedShare), resolvedShare.name)">下载文件</el-button>
      <el-button @click="emit('save', resolvedShare)">转存到云盘</el-button>
    </article>
  </div>
</template>

<style scoped>
.resolve-box { max-width: 580px; margin: 12px auto 22px; width: 100%; }
.resolved-card { margin-top: 22px; background: #eaf8f5; padding: 18px; border-radius: 14px; overflow-wrap: anywhere; }
.hint { margin-bottom: 14px; }
</style>
