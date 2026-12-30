/**
 * 认证相关接口：当前用户、注册、登录、退出、修改密码。
 */
import { api } from "./client";
import type { UserProfile } from "../types";

export function fetchMe(): Promise<UserProfile> {
  return api("/me");
}

export function registerAccount(username: string, password: string, email: string, code: string) {
  return api("/auth/register", "POST", { username, password, email, code });
}

export function requestRegistrationCode(email: string) {
  return api("/auth/register-code", "POST", { email });
}

export function loginAccount(username: string, password: string) {
  return api("/auth/login", "POST", { username, password });
}

// 登录发码不要求会话。绑定或更换邮箱需要当前会话、CSRF 令牌和密码。
export function requestEmailCode(email: string, password?: string) {
  return password === undefined
    ? api("/auth/email-code", "POST", { email })
    : api("/me/email-code", "POST", { email, password });
}

export function loginWithCode(email: string, code: string) {
  return api("/auth/login", "POST", { email, code });
}

export function bindEmail(email: string, password: string, code: string) {
  return api("/me/email", "PATCH", { email, password, code });
}

export function logoutAccount() {
  return api("/auth/logout", "POST");
}

export function changePassword(oldPassword: string, newPassword: string) {
  return api("/me/password", "PATCH", { oldPassword, newPassword });
}
