<!-- 管理后台页面：顶部统计卡片、用户与配额/传输任务/操作日志三个标签页，以及配额调整与传输详情弹窗。 -->
<script setup lang="ts">
import { onMounted, ref } from "vue";
import { fetchMe } from "../api";
import type { CurrentUser } from "../types";
import { extractError, formatAdminBytes } from "../utils/admin";
import { useAdminLogs } from "../composables/useAdminLogs";
import { useAdminUsers } from "../composables/useAdminUsers";
import { useAdminTransfers } from "../composables/useAdminTransfers";
import { useAdminStats } from "../composables/useAdminStats";
import { useAdminAuditLogs } from "../composables/useAdminAuditLogs";
import { useAdminFiles } from "../composables/useAdminFiles";
import AdminUsersTab from "../components/admin/AdminUsersTab.vue";
import AdminTransfersTab from "../components/admin/AdminTransfersTab.vue";
import AdminLogsTab from "../components/admin/AdminLogsTab.vue";
import AdminAuditLogsTab from "../components/admin/AdminAuditLogsTab.vue";
import AdminStatsPanel from "../components/admin/AdminStatsPanel.vue";
import AdminFilesTab from "../components/admin/AdminFilesTab.vue";
import QuotaDialog from "../components/admin/QuotaDialog.vue";
import TransferDetailDialog from "../components/admin/TransferDetailDialog.vue";

defineProps<{ parentId: string }>();
defineEmits<{ (e: "refresh"): void }>();

const activeTab = ref<"users" | "files" | "transfers" | "stats" | "logs" | "audit">("users");
const me = ref<CurrentUser | null>(null);
const refreshingAll = ref(false);

const { logs, logFilter, errorLogCount, filteredLogs, addLog, exportLogs, clearLogs } = useAdminLogs(
  () => me.value?.username
);

const {
  userTotal,
  userPage,
  userPageSize,
  usersLoading,
  userBusy,
  userFilter,
  quotaDialogVisible,
  quotaTarget,
  quotaUnit,
  quotaInputValue,
  quotaSaving,
  quotaPresets,
  enabledUserCount,
  disabledUserCount,
  totalUsedBytes,
  totalReservedBytes,
  totalQuotaBytes,
  filteredUsers,
  computedQuotaBytes,
  loadUsers,
  handleUserPageChange,
  handleUserSizeChange,
  toggleUserEnabled,
  openQuotaDialog,
  handleUnitChange,
  applyQuotaPreset,
  saveQuota,
} = useAdminUsers(addLog);

const {
  transferTotal,
  transferPage,
  transferPageSize,
  transfersLoading,
  batchCleaning,
  transferBusy,
  transferFilter,
  detailDialogVisible,
  selectedTransfer,
  activeTransferCount,
  cleanableTransfers,
  filteredTransfers,
  loadTransfers,
  handleTransferPageChange,
  handleTransferSizeChange,
  openTransferDetail,
  cleanTransfer,
  cleanAllCleanable,
} = useAdminTransfers(addLog);

const { stats, statsLoading, statsError, loadStats } = useAdminStats();

const {
  items: auditItems,
  total: auditTotal,
  page: auditPage,
  pageSize: auditPageSize,
  loading: auditLoading,
  action: auditAction,
  loadAuditLogs,
  handleAuditPageChange,
  handleAuditSizeChange,
  applyAuditAction,
} = useAdminAuditLogs();

const {
  files: reviewFiles,
  total: reviewTotal,
  page: reviewPage,
  pageSize: reviewPageSize,
  loading: reviewLoading,
  busy: reviewBusy,
  filter: reviewFilter,
  loadFiles: loadReviewFiles,
  handlePageChange: handleReviewPageChange,
  handleSizeChange: handleReviewSizeChange,
  applyFilter: applyReviewFilter,
  reviewFile,
} = useAdminFiles(addLog);

async function loadMe() {
  try {
    me.value = await fetchMe();
  } catch (err) {
    addLog("WARN", "加载当前用户", "/me", extractError(err));
  }
}

async function refreshAll() {
  refreshingAll.value = true;
  try {
    await Promise.all([loadUsers(), loadTransfers(), loadStats(), loadAuditLogs(1), loadReviewFiles(1)]);
    addLog("INFO", "刷新面板", "全部数据", `用户 ${userTotal.value}，任务 ${transferTotal.value}`);
  } finally {
    refreshingAll.value = false;
  }
}

onMounted(async () => {
  await loadMe();
  await Promise.all([loadUsers(), loadTransfers(), loadStats(), loadAuditLogs(1), loadReviewFiles(1)]);
});
</script>

<template>
  <div class="admin-panel">
    <div class="admin-header">
      <div>
        <h2 class="admin-title">SwiftCloud 系统管理面板</h2>
        <span class="admin-sub" v-if="me">当前管理员：{{ me.username }} ({{ me.role }})</span>
      </div>
      <el-button type="primary" :loading="refreshingAll" @click="refreshAll">刷新数据</el-button>
    </div>

    <el-row :gutter="16" class="stats-row">
      <el-col :xs="24" :sm="12" :md="6">
        <el-card shadow="hover" class="stat-card">
          <div class="stat-label">账号总览</div>
          <div class="stat-value">{{ stats ? stats.userCount : userTotal }}</div>
          <div class="stat-foot">
            <template v-if="stats">启用 {{ stats.enabledUserCount }} / 禁用 {{ stats.userCount - stats.enabledUserCount }}</template>
            <template v-else>本页启用 {{ enabledUserCount }} / 禁用 {{ disabledUserCount }}</template>
          </div>
        </el-card>
      </el-col>
      <el-col :xs="24" :sm="12" :md="6">
        <el-card shadow="hover" class="stat-card">
          <div class="stat-label">存储占用</div>
          <div class="stat-value">{{ formatAdminBytes(stats ? stats.totalUsedBytes : totalUsedBytes) }}</div>
          <div class="stat-foot">
            预留 {{ formatAdminBytes(stats ? stats.totalReservedBytes : totalReservedBytes) }} / 配额 {{ formatAdminBytes(stats ? stats.totalQuotaBytes : totalQuotaBytes) }}
          </div>
        </el-card>
      </el-col>
      <el-col :xs="24" :sm="12" :md="6">
        <el-card shadow="hover" class="stat-card">
          <div class="stat-label">传输任务</div>
          <div class="stat-value">{{ stats ? stats.taskCount : transferTotal }}</div>
          <div class="stat-foot">
            活跃 {{ stats ? stats.activeTaskCount : activeTransferCount }} / 可清理 {{ cleanableTransfers.length }}
          </div>
        </el-card>
      </el-col>
      <el-col :xs="24" :sm="12" :md="6">
        <el-card shadow="hover" class="stat-card">
          <div class="stat-label">文件与分享</div>
          <div class="stat-value">{{ stats ? stats.fileCount : "-" }}</div>
          <div class="stat-foot">
            文件夹 {{ stats ? stats.folderCount : "-" }} / 分享 {{ stats ? stats.shareCount : "-" }}
          </div>
        </el-card>
      </el-col>
    </el-row>

    <el-card shadow="never" class="main-card">
      <el-tabs v-model="activeTab">
        <el-tab-pane label="用户与配额" name="users">
          <AdminUsersTab
            :me="me"
            :filtered-users="filteredUsers"
            :users-loading="usersLoading"
            :user-busy="userBusy"
            :user-filter="userFilter"
            :user-page="userPage"
            :user-page-size="userPageSize"
            :user-total="userTotal"
            @load-users="loadUsers"
            @toggle-enabled="toggleUserEnabled"
            @open-quota="openQuotaDialog"
            @page-change="handleUserPageChange"
            @size-change="handleUserSizeChange"
          />
        </el-tab-pane>

        <el-tab-pane label="文件审核" name="files">
          <AdminFilesTab
            :files="reviewFiles"
            :loading="reviewLoading"
            :busy="reviewBusy"
            :filter="reviewFilter"
            :page="reviewPage"
            :page-size="reviewPageSize"
            :total="reviewTotal"
            @load="loadReviewFiles()"
            @filter-change="applyReviewFilter"
            @review="reviewFile"
            @page-change="handleReviewPageChange"
            @size-change="handleReviewSizeChange"
          />
        </el-tab-pane>

        <el-tab-pane label="传输任务" name="transfers">
          <AdminTransfersTab
            :filtered-transfers="filteredTransfers"
            :transfers-loading="transfersLoading"
            :batch-cleaning="batchCleaning"
            :transfer-busy="transferBusy"
            :transfer-filter="transferFilter"
            :cleanable-transfers="cleanableTransfers"
            :transfer-page="transferPage"
            :transfer-page-size="transferPageSize"
            :transfer-total="transferTotal"
            @load-transfers="loadTransfers"
            @clean-all="cleanAllCleanable"
            @open-detail="openTransferDetail"
            @clean="cleanTransfer"
            @page-change="handleTransferPageChange"
            @size-change="handleTransferSizeChange"
          />
        </el-tab-pane>

        <el-tab-pane label="存储统计" name="stats">
          <AdminStatsPanel :stats="stats" :loading="statsLoading" :error="statsError" />
        </el-tab-pane>

        <el-tab-pane label="审计日志" name="audit">
          <AdminAuditLogsTab
            v-model:action="auditAction"
            :items="auditItems"
            :loading="auditLoading"
            :page="auditPage"
            :page-size="auditPageSize"
            :total="auditTotal"
            @refresh="loadAuditLogs()"
            @action-change="applyAuditAction"
            @page-change="handleAuditPageChange"
            @size-change="handleAuditSizeChange"
          />
        </el-tab-pane>

        <el-tab-pane label="本地操作日志" name="logs">
          <AdminLogsTab
            :logs="logs"
            :filtered-logs="filteredLogs"
            :log-filter="logFilter"
            @export="exportLogs"
            @clear="clearLogs"
          />
        </el-tab-pane>
      </el-tabs>
    </el-card>

    <QuotaDialog
      v-model="quotaDialogVisible"
      v-model:unit="quotaUnit"
      v-model:input-value="quotaInputValue"
      :target="quotaTarget"
      :saving="quotaSaving"
      :presets="quotaPresets"
      :computed-bytes="computedQuotaBytes"
      @unit-change="handleUnitChange"
      @apply-preset="applyQuotaPreset"
      @save="saveQuota"
    />

    <TransferDetailDialog
      v-model="detailDialogVisible"
      :transfer="selectedTransfer"
    />
  </div>
</template>

<style scoped>
.admin-panel {
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.admin-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
}

.admin-title {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  color: #303133;
}

.admin-sub {
  font-size: 13px;
  color: #909399;
}

.stats-row {
  row-gap: 12px;
}

.stat-card {
  height: 100%;
}

.stat-label {
  font-size: 13px;
  color: #909399;
}

.stat-value {
  margin: 6px 0;
  font-size: 24px;
  font-weight: 600;
  color: #303133;
}

.stat-foot {
  font-size: 12px;
  color: #606266;
}

.main-card {
  border-radius: 8px;
}
</style>
