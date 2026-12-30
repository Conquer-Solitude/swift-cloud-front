<!-- 管理后台-用户与配额标签页：筛选工具栏、用户表格（角色、启停开关、配额进度、调整配额）与分页。 -->
<script setup lang="ts">
import type { AdminUser, CurrentUser } from "../../types";
import { calcUsagePercent, formatAdminBytes } from "../../utils/admin";

defineProps<{
  me: CurrentUser | null;
  filteredUsers: AdminUser[];
  usersLoading: boolean;
  userBusy: Record<string, boolean>;
  userFilter: { keyword: string; role: string; status: string };
  userPage: number;
  userPageSize: number;
  userTotal: number;
}>();

const emit = defineEmits<{
  (e: "load-users"): void;
  (e: "toggle-enabled", user: AdminUser, next: boolean): void;
  (e: "open-quota", user: AdminUser): void;
  (e: "page-change", page: number): void;
  (e: "size-change", size: number): void;
}>();
</script>

<template>
  <div>
    <div class="toolbar">
      <el-input
        v-model="userFilter.keyword"
        placeholder="筛选用户名或 ID"
        clearable
        style="width: 220px"
      />
      <el-select v-model="userFilter.role" style="width: 130px">
        <el-option label="全部角色" value="ALL" />
        <el-option label="管理员" value="ADMIN" />
        <el-option label="普通用户" value="USER" />
      </el-select>
      <el-select v-model="userFilter.status" style="width: 130px">
        <el-option label="全部状态" value="ALL" />
        <el-option label="已启用" value="ENABLED" />
        <el-option label="已停用" value="DISABLED" />
      </el-select>
      <el-button :loading="usersLoading" @click="emit('load-users')">刷新用户</el-button>
    </div>

    <el-table :data="filteredUsers" v-loading="usersLoading" border stripe style="width: 100%">
      <el-table-column label="用户" min-width="180">
        <template #default="{ row }">
          <div class="cell-primary">{{ row.username }}</div>
          <div class="cell-sub">ID: {{ row.id }}</div>
        </template>
      </el-table-column>

      <el-table-column label="角色" width="110" align="center">
        <template #default="{ row }">
          <el-tag :type="row.role === 'ADMIN' ? 'danger' : 'info'" size="small">
            {{ row.role === 'ADMIN' ? 'ADMIN' : 'USER' }}
          </el-tag>
        </template>
      </el-table-column>

      <el-table-column label="账号启停" width="130" align="center">
        <template #default="{ row }">
          <el-switch
            :model-value="row.enabled"
            :loading="Boolean(userBusy[row.id])"
            :disabled="Boolean(me && me.id === row.id)"
            inline-prompt
            active-text="启用"
            inactive-text="停用"
            @change="(val: string | number | boolean) => emit('toggle-enabled', row, Boolean(val))"
          />
        </template>
      </el-table-column>

      <el-table-column label="存储配额使用" min-width="260">
        <template #default="{ row }">
          <el-progress
            :percentage="calcUsagePercent(row)"
            :status="calcUsagePercent(row) >= 95 ? 'exception' : calcUsagePercent(row) >= 80 ? 'warning' : undefined"
            :stroke-width="10"
          />
          <div class="cell-sub">
            已用 {{ formatAdminBytes(row.usedBytes) }} · 预留 {{ formatAdminBytes(row.reservedBytes) }} / 配额 {{ formatAdminBytes(row.quotaBytes) }}
          </div>
        </template>
      </el-table-column>

      <el-table-column label="操作" width="130" fixed="right" align="center">
        <template #default="{ row }">
          <el-button size="small" type="primary" link @click="emit('open-quota', row)">
            调整配额
          </el-button>
        </template>
      </el-table-column>
    </el-table>

    <div class="pager">
      <el-pagination
        :current-page="userPage"
        :page-size="userPageSize"
        :page-sizes="[10, 20, 50, 100]"
        :total="userTotal"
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
