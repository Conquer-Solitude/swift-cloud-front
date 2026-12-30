/**
 * 认证状态逻辑：会话校验（loadMe）、登录/注册提交、退出登录，维护 authChecked/user/authForm 等状态。
 */
import { reactive, ref } from "vue";
import { ElMessage } from "element-plus";
import { fetchMe, loginAccount, loginWithCode, logoutAccount, registerAccount } from "../api";
import type { UserProfile } from "../types";

export function useAuth() {
  const authChecked = ref(false);
  const user = ref<UserProfile | null>(null);
  const authTab = ref<"login" | "email" | "register">("login");
  const authLoading = ref(false);
  const authForm = reactive({ username: "", password: "", confirm: "", email: "", code: "" });

  /** 拉取当前登录用户；silent=true 时失败也不清空用户（用于后台静默刷新） */
  async function loadMe(silent = false): Promise<boolean> {
    try {
      user.value = await fetchMe();
      return true;
    } catch {
      if (!silent) user.value = null;
      return false;
    } finally {
      authChecked.value = true;
    }
  }

  /** 校验并提交登录 / 注册；成功后返回 true，由调用方重置工作区并加载文件 */
  async function submitAuth(): Promise<boolean> {
    const username = authForm.username.trim();
    const password = authForm.password;
    if (authLoading.value) return false;
    const byEmail = authTab.value === "email";
    if (authTab.value !== "login" && (!authForm.email.trim() || !/^[0-9]{6}$/.test(authForm.code))) {
      ElMessage.warning("请输入邮箱和 6 位验证码");
      return false;
    }
    if (!byEmail && (!username || !password)) {
      ElMessage.warning("请输入用户名和密码");
      return false;
    }
    if (authTab.value === "register" && password !== authForm.confirm) {
      ElMessage.warning("两次输入的密码不一致");
      return false;
    }
    authLoading.value = true;
    try {
      if (authTab.value === "register") {
        await registerAccount(username, password, authForm.email.trim(), authForm.code);
        ElMessage.success("注册成功，正在自动登录");
      }
      if (byEmail) await loginWithCode(authForm.email.trim(), authForm.code);
      else await loginAccount(username, password);
      authForm.code = "";
      authForm.email = "";
      authForm.password = "";
      authForm.confirm = "";
      return await loadMe();
    } catch {
      // api 已向用户展示服务端返回的原因。
      return false;
    } finally {
      authLoading.value = false;
    }
  }

  /** 仅发送退出请求并清空当前用户；工作区状态由调用方清理 */
  async function requestLogout() {
    await logoutAccount();
    user.value = null;
    authTab.value = "login";
    authForm.username = "";
    ElMessage.success("已退出登录");
  }

  return {
    authChecked,
    user,
    authTab,
    authLoading,
    authForm,
    loadMe,
    submitAuth,
    requestLogout,
  };
}
