/**
 * 管理后台全局统计逻辑：调用 GET /api/v1/admin/stats 获取服务端汇总数据（用户、文件、对象、任务、配额等），
 * 供顶部统计卡片与可视化面板使用。
 */
import { ref } from "vue";
import { ElMessage } from "element-plus";
import { getAdminStats } from "../api";
import type { AdminStats } from "../types";
import { extractError } from "../utils/admin";

export function useAdminStats() {
  const stats = ref<AdminStats | null>(null);
  const statsLoading = ref(false);
  const statsError = ref("");

  async function loadStats() {
    statsLoading.value = true;
    statsError.value = "";
    try {
      stats.value = await getAdminStats();
    } catch (err) {
      statsError.value = extractError(err);
      ElMessage.error(`加载存储统计失败：${statsError.value}`);
    } finally {
      statsLoading.value = false;
    }
  }

  return { stats, statsLoading, statsError, loadStats };
}
