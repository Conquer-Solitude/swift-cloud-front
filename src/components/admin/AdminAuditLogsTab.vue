<!-- 管理后台-服务端审计日志标签页：按操作类型筛选，分页展示服务端审计日志（操作、目标、详情、操作人、时间）。 -->
<script setup lang="ts">
import type { ServerAuditLog } from "../../types";
import { formatAdminTime } from "../../utils/admin";
import { AUDIT_ACTION_OPTIONS } from "../../composables/useAdminAuditLogs";

const action = defineModel<string>("action", { required: true });

defineProps<{
  items: ServerAuditLog[];
  loading: boolean;
  page: number;
  pageSize: number;
  total: number;
}>();

const emit = defineEmits<{
  (e: "refresh"): void;
  (e: "action-change"): void;
  (e: "page-change", page: number): void;
  (e: "size-change", size: number): void;
}>();
</script>

<template>
  <div>
    <div class="toolbar">
      <el-select v-model="action" style="width: 200px" @change="emit('action-change')">
        <el-option v-for="opt in AUDIT_ACTION_OPTIONS" :key="opt.value" :label="opt.label" :value="opt.value" />
      </el-select>
      <el-button :loading="loading" @click="emit('refresh')">刷新审计日志</el-button>
    </div>

    <el-table :data="items" v-loading="loading" border stripe style="width: 100%">
      <el-table-column label="时间" width="180">
        <template #default="{ row }">{{ formatAdminTime(row.createdAt) }}</template>
      </el-table-column>
      <el-table-column prop="action" label="操作" width="200" />
      <el-table-column prop="actorId" label="操作人" width="180" show-overflow-tooltip />
      <el-table-column prop="targetId" label="目标" width="200" show-overflow-tooltip />
      <el-table-column prop="detail" label="详情" min-width="240" show-overflow-tooltip />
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

.pager {
  margin-top: 16px;
  display: flex;
  justify-content: flex-end;
}
</style>
