/**
 * 管理后台文件审核逻辑：分页列出全部用户文件，支持关键字与审核状态筛选，
 * 并对单个文件设置审核状态（PENDING 待审 / APPROVED 通过 / BLOCKED 拦截）。
 */
import { reactive, ref } from "vue";
import { ElMessage } from "element-plus";
import { listAdminFiles, reviewAdminFile } from "../api";
import type { AdminFileItem, ReviewStatus } from "../types";
import { extractError } from "../utils/admin";

export const REVIEW_STATUS_LABELS: Record<string, string> = {
  PENDING: "待审核",
  APPROVED: "已通过",
  BLOCKED: "已拦截",
};

export function useAdminFiles(addLog?: (level: any, action: string, target: string, detail: string) => void) {
  const files = ref<AdminFileItem[]>([]);
  const total = ref(0);
  const page = ref(1);
  const pageSize = ref(20);
  const loading = ref(false);
  const busy = reactive<Record<string, boolean>>({});
  const filter = reactive<{ keyword: string; status: string }>({ keyword: "", status: "" });

  async function loadFiles(p = page.value) {
    page.value = p;
    loading.value = true;
    try {
      const res = await listAdminFiles(page.value, pageSize.value, filter.keyword.trim(), filter.status);
      files.value = Array.isArray(res) ? res : res?.items || [];
      total.value = typeof res?.total === "number" ? res.total : files.value.length;
    } catch (err) {
      const msg = extractError(err);
      ElMessage.error(`加载文件列表失败：${msg}`);
      addLog?.("ERROR", "查询文件列表", "/admin/files", msg);
    } finally {
      loading.value = false;
    }
  }

  function handlePageChange(p: number) {
    loadFiles(p);
  }

  function handleSizeChange(size: number) {
    pageSize.value = size;
    loadFiles(1);
  }

  function applyFilter() {
    loadFiles(1);
  }

  /** 审核单个文件：成功后用返回条目更新当前行 */
  async function reviewFile(row: AdminFileItem, status: ReviewStatus) {
    if (busy[row.id] || row.status === status) return;
    busy[row.id] = true;
    try {
      const updated = await reviewAdminFile(row.id, status);
      const index = files.value.findIndex((f) => f.id === row.id);
      if (index >= 0) {
        files.value[index] = updated && typeof updated === "object" && updated.id
          ? updated
          : { ...files.value[index], status };
      }
      ElMessage.success(`已将「${row.name}」设为${REVIEW_STATUS_LABELS[status]}`);
      addLog?.("SUCCESS", "审核文件", `${row.name} (${row.id})`, `status -> ${status}`);
    } catch (err) {
      const msg = extractError(err);
      ElMessage.error(`审核操作失败：${msg}`);
      addLog?.("ERROR", "审核文件", `${row.name} (${row.id})`, msg);
    } finally {
      busy[row.id] = false;
    }
  }

  return {
    files,
    total,
    page,
    pageSize,
    loading,
    busy,
    filter,
    loadFiles,
    handlePageChange,
    handleSizeChange,
    applyFilter,
    reviewFile,
  };
}
