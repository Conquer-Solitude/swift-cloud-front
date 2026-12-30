/**
 * 通用请求客户端：封装 fetch 调用 /api/v1，自动附带 CSRF 令牌与幂等键，统一错误提示并同步服务端返回的 csrfToken。
 */
import {ref} from "vue"
import {ElMessage} from "element-plus"

export const csrf = ref("")
let account = ""

function changedSession(message: string): never {
  csrf.value = ""
  account = ""
  window.dispatchEvent(new Event("swiftcloud-session-changed"))
  throw new Error(message)
}

export async function api(path: string, method = "GET", body?: unknown) {
  const response = await fetch("/api/v1" + path, {
    method,
    credentials: "same-origin",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      "X-CSRF-Token": csrf.value,
      "Idempotency-Key": crypto.randomUUID()
    },
    body: body === undefined ? undefined : JSON.stringify(body)
  }).catch((error) => {
    ElMessage.error("无法连接云盘服务，请检查网络和后端地址")
    throw error
  })
  const data = await response.json().catch(() => null)
  if (!response.ok) {
    const error = new Error(data?.message || `请求失败 ${response.status}`)
    if (response.status === 401 && account) {
      changedSession("会话已变更，请重新登录后再试")
    }
    if (path !== "/me" || response.status !== 401) ElMessage.error(error.message)
    throw error
  }
  if (path === "/me" || path === "/auth/login") {
    if (!data?.csrfToken || !data.id || (path === "/me" && account && account !== data.id)) {
      changedSession("账号已切换，请重新登录")
    }
    account = data.id
    csrf.value = data.csrfToken
  }
  if (path === "/auth/logout") {
    account = ""
    csrf.value = ""
  }
  return data
}
