<!-- 个人设置弹窗：展示账号与配额信息，验证登录邮箱并修改登录密码。 -->
<script setup lang="ts">
import { reactive, ref, watch } from "vue";
import { ElMessage } from "element-plus";
import { bindEmail } from "../api";
import EmailCodeFields from "./EmailCodeFields.vue";
import type { UserProfile } from "../types";
import { formatBytes } from "../utils/format";

const visible = defineModel<boolean>({ required: true });

defineProps<{
  user: UserProfile;
  form: {
    oldPassword: string;
    newPassword: string;
    confirmPassword: string;
    submitting: boolean;
  };
}>();

const emit = defineEmits<{ (e: "submit"): void; (e: "bound"): void }>();
const binding = reactive({ email: "", password: "", code: "" });
const saving = ref(false);
function clearBinding() {
  Object.assign(binding, { email: "", password: "", code: "" });
}
watch(visible, clearBinding);

async function submitBinding() {
  if (saving.value) return;
  if (!binding.password || !binding.email.trim() || !/^[0-9]{6}$/.test(binding.code)) {
    ElMessage.warning("请填写当前密码、邮箱和 6 位验证码");
    return;
  }
  saving.value = true;
  try {
    await bindEmail(binding.email.trim(), binding.password, binding.code);
    clearBinding();
    emit("bound");
    ElMessage.success("绑定成功，今后可使用邮箱验证码登录");
  } catch {
    // 通用请求层已经展示错误，保留表单方便重试。
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <el-dialog v-model="visible" title="个人设置" width="460px">
    <div class="profile-meta">
      <div><strong>用户名：</strong>{{ user.username }}</div>
      <div><strong>账号角色：</strong>{{ user.role === "ADMIN" ? "管理员" : "普通用户" }}</div>
      <div>
        <strong>空间配额：</strong>
        已用 {{ formatBytes(user.usedBytes) }} / 预留 {{ formatBytes(user.reservedBytes) }} / 总额
        {{ formatBytes(user.quotaBytes) }}
      </div>
    </div>
    <el-collapse accordion>
      <el-collapse-item :title="user.email ? `更换登录邮箱 · ${user.email}` : '绑定登录邮箱'" name="email">
        <el-form label-position="top" @submit.prevent="submitBinding">
          <el-form-item label="当前密码">
            <el-input v-model="binding.password" type="password" autocomplete="current-password" show-password />
          </el-form-item>
          <EmailCodeFields v-if="visible" v-model:email="binding.email" v-model:code="binding.code"
            :password="binding.password" :busy="saving" />
          <el-button type="primary" native-type="submit" :loading="saving">确认绑定</el-button>
        </el-form>
      </el-collapse-item>
    </el-collapse>
    <el-divider>修改登录密码</el-divider>
    <el-form label-position="top" @submit.prevent="emit('submit')">
      <el-form-item label="当前密码">
        <el-input v-model="form.oldPassword" type="password" show-password />
      </el-form-item>
      <el-form-item label="新密码">
        <el-input v-model="form.newPassword" type="password" show-password />
      </el-form-item>
      <el-form-item label="确认新密码">
        <el-input v-model="form.confirmPassword" type="password" show-password />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="visible = false">关闭</el-button>
      <el-button type="primary" :loading="form.submitting" @click="emit('submit')">
        更新密码
      </el-button>
    </template>
  </el-dialog>
</template>

<style scoped>
.profile-meta {
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 14px;
  background: #f4f8ff;
  padding: 12px 14px;
  border-radius: 8px;
  color: #1e293b;
}
</style>
