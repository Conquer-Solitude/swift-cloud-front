/**
 * 管理后台服务端审计日志逻辑：调用 GET /api/v1/admin/logs 分页查询服务端审计日志，
 * 支持按 action 精确过滤，与浏览器本地操作日志分开管理。
 */
import { ref } from "vue";
import { ElMessage } from "element-plus";
import { listAdminLogs } from "../api";
import type { ServerAuditLog } from "../types";
import { extractError } from "../utils/admin";

export const AUDIT_ACTION_OPTIONS = [
  { label: "全部操作", value: "" },
  { label: "登录", value: "LOGIN" },
  { label: "退出登录", value: "LOGOUT" },
  { label: "注册", value: "REGISTER" },
  { label: "修改密码", value: "CHANGE_PASSWORD" },
  { label: "管理员初始化", value: "ADMIN_INIT" },
  { label: "管理员修改用户", value: "ADMIN_UPDATE_USER" },
  { label: "管理员删除传输任务", value: "ADMIN_DELETE_TRANSFER" },
  { label: "管理员审核文件", value: "ADMIN_REVIEW_FILE" },
];

export function useAdminAuditLogs() {
  const items = ref<ServerAuditLog[]>([]);
  const total = ref(0);
  const page = ref(1);
  const pageSize = ref(20);
  const loading = ref(false);
  const action = ref("");

  async function loadAuditLogs(p = page.value) {
    page.value = p;
    loading.value = true;
    try {
      const res = await listAdminLogs(page.value, pageSize.value, action.value);
      items.value = Array.isArray(res) ? res : res?.items || [];
      total.value = typeof res?.total === "number" ? res.total : items.value.length;
    } catch (err) {
      ElMessage.error(`加载审计日志失败：${extractError(err)}`);
    } finally {
      loading.value = false;
    }
  }

  function handleAuditPageChange(p: number) {
    loadAuditLogs(p);
  }

  function handleAuditSizeChange(size: number) {
    pageSize.value = size;
    loadAuditLogs(1);
  }

  function applyAuditAction() {
    loadAuditLogs(1);
  }

  return {
    items,
    total,
    page,
    pageSize,
    loading,
    action,
    loadAuditLogs,
    handleAuditPageChange,
    handleAuditSizeChange,
    applyAuditAction,
  };
}
