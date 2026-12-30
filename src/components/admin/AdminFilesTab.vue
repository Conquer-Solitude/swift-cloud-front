<!-- 管理后台-文件审核标签页：按关键字与审核状态筛选全部用户文件，支持通过/拦截/恢复待审操作。 -->
<script setup lang="ts">
import type { AdminFileItem, ReviewStatus } from "../../types";
import { formatAdminBytes, formatAdminTime } from "../../utils/admin";
import { REVIEW_STATUS_LABELS } from "../../composables/useAdminFiles";

defineProps<{
  files: AdminFileItem[];
  loading: boolean;
  busy: Record<string, boolean>;
  filter: { keyword: string; status: string };
  page: number;
  pageSize: number;
  total: number;
}>();

const emit = defineEmits<{
  (e: "load"): void;
  (e: "filter-change"): void;
  (e: "review", row: AdminFileItem, status: ReviewStatus): void;
  (e: "page-change", page: number): void;
  (e: "size-change", size: number): void;
}>();

function statusTag(status?: string): "success" | "danger" | "warning" | "info" {
  if (status === "APPROVED") return "success";
  if (status === "BLOCKED") return "danger";
  if (status === "PENDING") return "warning";
  return "info";
}
</script>

<template>
  <div>
    <div class="toolbar">
      <el-input
        v-model="filter.keyword"
        placeholder="筛选文件名、用户或 ID"
        clearable
        style="width: 240px"
        @keyup.enter="emit('filter-change')"
        @clear="emit('filter-change')"
      />
      <el-select v-model="filter.status" style="width: 140px" @change="emit('filter-change')">
        <el-option label="全部状态" value="" />
        <el-option label="待审核" value="PENDING" />
        <el-option label="已通过" value="APPROVED" />
        <el-option label="已拦截" value="BLOCKED" />
      </el-select>
      <el-button :loading="loading" @click="emit('load')">刷新文件</el-button>
    </div>

    <el-table :data="files" v-loading="loading" border stripe style="width: 100%">
      <el-table-column label="文件" min-width="220">
        <template #default="{ row }">
          <div class="cell-primary">{{ row.name || '(未命名)' }}</div>
          <div class="cell-sub">ID: {{ row.id }}</div>
        </template>
      </el-table-column>
      <el-table-column label="所属用户" width="180" show-overflow-tooltip>
        <template #default="{ row }">{{ row.username || row.ownerId || '-' }}</template>
      </el-table-column>
      <el-table-column label="大小" width="120">
        <template #default="{ row }">{{ formatAdminBytes(row.size) }}</template>
      </el-table-column>
      <el-table-column label="更新时间" width="180">
        <template #default="{ row }">{{ formatAdminTime(row.updatedAt) }}</template>
      </el-table-column>
      <el-table-column label="审核状态" width="110" align="center">
        <template #default="{ row }">
          <el-tag :type="statusTag(row.status)" size="small">
            {{ REVIEW_STATUS_LABELS[row.status || 'PENDING'] || row.status }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="210" fixed="right" align="center">
        <template #default="{ row }">
          <el-button
            size="small"
            link
            type="success"
            :disabled="row.status === 'APPROVED' || Boolean(busy[row.id])"
            @click="emit('review', row, 'APPROVED')"
          >通过</el-button>
          <el-button
            size="small"
            link
            type="danger"
            :disabled="row.status === 'BLOCKED' || Boolean(busy[row.id])"
            @click="emit('review', row, 'BLOCKED')"
          >拦截</el-button>
          <el-button
            size="small"
            link
            type="warning"
            :disabled="row.status === 'PENDING' || Boolean(busy[row.id])"
            @click="emit('review', row, 'PENDING')"
          >待审</el-button>
        </template>
      </el-table-column>
    </el-table>

    <div class="pager">
      <el-pagination
        :current-page="page"
        :page-size="pageSize"
        :page-sizes="[10, 20, 50, 100]"
        :total="total"
        layout="total, sizes, prev, pager, next"
        @current-change="(p: number) => emit('page-change', p)"
        @size-change="(s: number) => emit('size-change', s)"
      />
    </div>
  </div>
</template>

<style scoped>
.toolbar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 14px;
}

.cell-primary {
  font-weight: 500;
  color: #303133;
  word-break: break-all;
}

.cell-sub {
  font-size: 12px;
  color: #909399;
  margin-top: 2px;
}

.pager {
  margin-top: 16px;
  display: flex;
  justify-content: flex-end;
}
</style>
