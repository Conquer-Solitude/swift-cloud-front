<!-- 登录、注册和绑定共用发码倒计时。传入 password 时只调用受保护的绑定接口。 -->
<script setup lang="ts">
import { ref, onBeforeUnmount, watch } from "vue";
import { ElMessage } from "element-plus";
import { requestEmailCode, requestRegistrationCode } from "../api";

const email = defineModel<string>("email", { required: true });
const code = defineModel<string>("code", { required: true });
const props = defineProps<{ password?: string; registration?: boolean; busy: boolean }>();
const waiting = ref(0);
const sending = ref(false);
let timer: number | undefined;
let disposed = false;
watch(email, () => { code.value = ""; });
onBeforeUnmount(() => {
  disposed = true;
  window.clearInterval(timer);
});

async function send() {
  if (sending.value || waiting.value || props.busy) return;
  if (props.password === "") return ElMessage.warning("请先输入当前密码");
  const address = email.value.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) return ElMessage.warning("请输入有效的邮箱地址");
  sending.value = true;
  try {
    if (props.registration) await requestRegistrationCode(address);
    else await requestEmailCode(address, props.password);
    if (disposed) return;
    code.value = "";
    ElMessage.success(props.registration ? "如邮箱尚未绑定，请查收注册验证码" : props.password === undefined
      ? "如邮箱已绑定且账号可用，请查收登录验证码" : "已提交发信请求，请查收绑定验证码");
    waiting.value = 60;
    timer = window.setInterval(() => {
      if (--waiting.value === 0) window.clearInterval(timer);
    }, 1000);
  } catch {
    // 接口已展示错误，发送失败时允许重新提交。
  } finally {
    sending.value = false;
  }
}
</script>

<template>
  <el-form-item label="邮箱地址">
    <el-input v-model="email" type="email" autocomplete="email" :maxlength="254"
      :disabled="sending || busy" placeholder="请输入邮箱地址" />
  </el-form-item>
  <el-form-item label="邮箱验证码">
    <div class="code-row">
      <el-input v-model="code" inputmode="numeric" autocomplete="one-time-code" :maxlength="6"
        placeholder="6 位数字" />
      <el-button native-type="button" :loading="sending" :disabled="busy || waiting > 0" @click="send">
        {{ waiting ? `${waiting} 秒后重发` : "获取验证码" }}
      </el-button>
    </div>
  </el-form-item>
</template>

<style scoped>
.code-row { display: flex; width: 100%; gap: 8px; }
.code-row .el-input { flex: 1; min-width: 0; }
</style>
