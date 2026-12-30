<script setup lang="ts">
import { ref, watch } from "vue";
import { findRecipient } from "../../api";
import type { FileItem } from "../../types";
import { formatShareSize } from "../../utils/share";

const visible = defineModel<boolean>({ required: true });
const props = defineProps<{
  form: {
    fileId: string;
    mode: "LINK" | "MEMBER";
    recipientBy: "username" | "email";
    recipient: string;
    recipientName: string;
    expiresAt: Date;
  };
  shareableFiles: FileItem[];
  creating: boolean;
}>();
const emit = defineEmits<{
  (e: "submit"): void;
  (e: "set-expire-days", days: number): void;
}>();
const checking = ref(false);
const form = props.form;
let revision = 0;
watch([visible, () => form.mode, () => form.recipientBy, () => form.recipient], () => {
  revision++;
  form.recipientName = "";
});
async function check() {
  if (checking.value || !form.recipient.trim()) return;
  const version = revision;
  checking.value = true;
  try {
    const result = await findRecipient(form.recipientBy, form.recipient.trim());
    if (revision === version) form.recipientName = result.recipientName;
  } catch { form.recipientName = ""; }
  finally { checking.value = false; }
}
</script>

<template>
  <el-dialog v-model="visible" title="创建分享" width="500px" destroy-on-close :close-on-click-modal="false">
    <el-form :model="form" label-position="top" :disabled="creating" size="large" @submit.prevent>
      <el-form-item label="分享方式">
        <el-radio-group v-model="form.mode">
          <el-radio-button value="LINK">链接分享</el-radio-button>
          <el-radio-button value="MEMBER">成员分享</el-radio-button>
        </el-radio-group>
        <p class="hint">{{ form.mode === 'LINK' ? '接收者登录后，凭链接和提取码访问文件。' : '仅指定成员可在「收到的分享」中访问文件。' }}</p>
      </el-form-item>
      <el-form-item label="分享文件" required>
        <el-select v-model="form.fileId" placeholder="选择当前目录文件或输入文件 ID" filterable allow-create default-first-option>
          <el-option v-for="item in shareableFiles" :key="item.id" :label="`${item.name}（${formatShareSize(item.size)}）`" :value="item.id" />
        </el-select>
      </el-form-item>
      <el-form-item v-if="form.mode === 'MEMBER'" label="接收成员" required>
        <el-radio-group v-model="form.recipientBy" size="small">
          <el-radio value="username">用户名</el-radio><el-radio value="email">邮箱</el-radio>
        </el-radio-group>
        <div class="lookup">
          <el-input v-model="form.recipient" :placeholder="form.recipientBy === 'email' ? '完整的已绑定邮箱' : '完整用户名，区分大小写'" @keyup.enter="check" />
          <el-button :loading="checking" :disabled="!form.recipient.trim()" @click="check">核对成员</el-button>
        </div>
        <div v-if="form.recipientName" class="confirmed" role="status">将分享给 <strong>{{ form.recipientName }}</strong></div>
      </el-form-item>
      <el-form-item label="有效期至" required>
        <el-date-picker v-model="form.expiresAt" type="datetime" placeholder="选择过期时间" style="width:100%" :disabled-date="(d: Date) => d.getTime() < Date.now() - 86400000" />
        <div class="quick"><el-button v-for="days in [1, 7, 30]" :key="days" size="small" plain @click="emit('set-expire-days', days)">{{ days }} 天后</el-button></div>
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button :disabled="creating" @click="visible = false">取消</el-button>
      <el-button type="primary" :loading="creating" :disabled="!form.fileId || (form.mode === 'MEMBER' && !form.recipientName)" @click="emit('submit')">{{ form.mode === 'MEMBER' ? '确认发送' : '创建链接' }}</el-button>
    </template>
  </el-dialog>
</template>

<style scoped>
.lookup { display: flex; gap: 8px; width: 100%; margin-top: 6px; }
.lookup .el-input { min-width: 0; flex: 1; }
.confirmed { color: var(--el-color-primary); width: 100%; line-height: 1.6; margin-top: 8px; }
.quick { display: flex; gap: 8px; margin-top: 10px; flex-wrap: wrap; }
.quick .el-button { margin: 0; }
.hint { width: 100%; }
.el-form-item:last-child { margin-bottom: 0; }
</style>
