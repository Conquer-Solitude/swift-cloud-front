<script setup lang="ts">
import { watch } from "vue";
import EmailCodeFields from "../components/EmailCodeFields.vue";
const tab = defineModel<"login" | "email" | "register">("tab", { required: true });
const props = defineProps<{
  form: { username: string; password: string; confirm: string; email: string; code: string };
  loading: boolean;
  extracting: boolean;
}>();
const emit = defineEmits<{ (e: "submit" | "cancel-link"): void }>();
watch(tab, () => { props.form.code = props.form.password = props.form.confirm = ""; });
</script>

<template>
  <main class="auth-page">
    <section class="auth-card">
      <div class="cover">
        <div class="wordmark"><span class="brand-badge">SC</span>SwiftCloud</div>
        <svg viewBox="0 0 400 540" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
          <defs>
            <linearGradient id="sky" x2="0" y2="1"><stop stop-color="#124566"/><stop offset=".6" stop-color="#61bac2"/><stop offset="1" stop-color="#fae6be"/></linearGradient>
            <linearGradient id="sea" x2="0" y2="1"><stop stop-color="#a6e2dc"/><stop offset="1" stop-color="#27788d"/></linearGradient>
          </defs>
          <path fill="url(#sky)" d="M0 0h400v540H0z"/>
          <circle cx="268" cy="312" r="48" fill="#fff4ce"/>
          <path fill="#d1ebe9" opacity=".64" d="M155 256q32-3 48-19t40-11q25-49 67-20t44 19q22-5 36 10h30v21zM0 288q28 0 36-15 28-39 65 0 26-3 55 15Z"/>
          <path fill="#5b9ba7" d="M0 321l60-23 103 57 47-30 60 40 95-67 40 18v94H0z"/>
          <path fill="#207689" d="M0 305l64 40 50-9 102 51 76-19 113-44v79H0z"/>
          <path fill="url(#sea)" d="M0 388h400v154H0z"/>
          <path fill="#fff4ce" opacity=".75" d="M216 398h104l-79 4zm16 17h62l-25 3zm-18 14h111l-65 3zm18 25h63l-33 2z"/>
          <path fill="#13516a" d="M0 343l90 25 72 41-162 14zm400 11-116 50 116 18z"/>
          <path fill="#10394f" d="M0 413q50 21 96 27t93 42L0 518zm400 30q-34 29-141 32T0 501v42h400z"/>
          <path d="M55 217q47 19 83-55" fill="none" stroke="#fff" stroke-dasharray="3 6"/>
          <path fill="#fff" d="M104 151l76-28-26 62-14-24z"/><path fill="#99dce3" d="M140 161l40-38-49 34 2 17z"/>
        </svg>
      </div>
      <div class="entry">
        <h1>{{ extracting ? '提取分享' : tab === 'register' ? '创建账号' : '登录云盘' }}</h1>
        <div v-if="extracting" class="intro">已识别分享链接。登录后输入提取码即可下载。<el-button link type="primary" @click="emit('cancel-link')">返回首页</el-button></div>
        <p v-else-if="tab === 'register'" class="intro">请使用本人邮箱，验证码 5 分钟内有效。</p>
        <p v-else-if="tab === 'email'" class="intro">使用已绑定的邮箱获取登录验证码。</p>
        <p v-else class="intro">使用账号密码登录，也可选择邮箱验证码。</p>
        <el-tabs v-model="tab" stretch class="auth-tabs">
          <el-tab-pane label="账号登录" name="login" :disabled="loading" />
          <el-tab-pane label="邮箱登录" name="email" :disabled="loading" />
          <el-tab-pane label="注册账号" name="register" :disabled="loading" />
        </el-tabs>
        <el-form label-position="top" size="large" :disabled="loading" @submit.prevent="emit('submit')">
          <el-form-item v-if="tab !== 'email'" label="用户名">
            <el-input v-model="form.username" placeholder="请输入用户名" autocomplete="username" maxlength="64" />
          </el-form-item>
          <EmailCodeFields v-if="tab !== 'login'" :key="tab" v-model:email="form.email" v-model:code="form.code" :registration="tab === 'register'" :busy="loading" />
          <el-form-item v-if="tab !== 'email'" label="密码">
            <el-input v-model="form.password" type="password" show-password placeholder="请输入密码" :autocomplete="tab === 'register' ? 'new-password' : 'current-password'" />
          </el-form-item>
          <el-form-item v-if="tab === 'register'" label="确认密码">
            <el-input v-model="form.confirm" type="password" show-password placeholder="请再次输入密码" autocomplete="new-password" />
          </el-form-item>
          <el-button type="primary" class="auth-submit" :loading="loading" native-type="submit">
            {{ tab === 'register' ? '注册并登录' : extracting ? '登录并继续提取' : '立即登录' }}
          </el-button>
        </el-form>
      </div>
    </section>
  </main>
</template>

<style scoped>
.auth-page { min-height: 100dvh; padding: 28px; display: grid; place-items: center; background: radial-gradient(ellipse at 20% 80%,#d6eee9,transparent 58%),#edf3f8; }
.auth-card { display: grid; grid-template-columns: .9fr 1.1fr; background: white; width: min(920px,100%); min-height: 536px; overflow: hidden; border-radius: 24px; box-shadow: 0 20px 70px #0b39491c; }
.cover { position: relative; background: #124566; }
.cover svg { position: absolute; inset: 0; width: 100%; height: 100%; }
.wordmark { position: relative; z-index: 1; padding: 32px; font-size: 22px; font-weight: 650; color: white; display: flex; align-items: center; gap: 12px; }
.entry { padding: 36px clamp(30px,5vw,65px); align-self: center; min-width: 0; }
h1 { margin: 0; font-size: 27px; letter-spacing: .02em; }
.intro { color: var(--muted); font-size: 14px; margin: 8px 0 18px; line-height: 1.65; }
.auth-tabs { margin-bottom: 6px; }
.auth-submit { width: 100%; margin-top: 6px; font-weight: 600; }
.entry :deep(.el-form-item) { margin-bottom: 15px; }
.entry :deep(.el-form-item__label) { margin-bottom: 5px; }
@media(max-width: 740px) {
  .auth-page { padding: 14px; grid-template-columns: minmax(0,1fr); }
  .auth-card { display: block; max-width: 460px; min-height: 0; border-radius: 17px; }
  .cover { height: 82px; overflow: hidden; }
  .cover svg { height: auto; top: -190%; opacity: .58; }
  .wordmark { padding: 22px; font-size: 19px; }
  .entry { padding: 22px 20px 28px; }
  h1 { font-size: 23px; }
  .auth-tabs :deep(.el-tabs__item) { font-size: 13px; padding: 0 8px; }
}
</style>
