<!-- 管理后台-操作日志标签页：日志筛选、导出 JSON、清空与日志表格。 -->
<script setup lang="ts">
import type { AuditLog } from "../../types";
import { formatAdminTime, logLevelTag } from "../../utils/admin";

defineProps<{
  logs: AuditLog[];
  filteredLogs: AuditLog[];
  logFilter: { keyword: string; level: string };
}>();

const emit = defineEmits<{
  (e: "export"): void;
  (e: "clear"): void;
}>();
</script>

<template>
  <div>
    <div class="toolbar">
      <el-input
        v-model="logFilter.keyword"
        placeholder="筛选操作、目标或详情"
        clearable
        style="width: 240px"
      />
      <el-select v-model="logFilter.level" style="width: 130px">
        <el-option label="全部级别" value="ALL" />
        <el-option label="成功" value="SUCCESS" />
        <el-option label="信息" value="INFO" />
        <el-option label="警告" value="WARN" />
        <el-option label="错误" value="ERROR" />
      </el-select>
      <el-button @click="emit('export')" :disabled="logs.length === 0">导出 JSON</el-button>
      <el-popconfirm title="确认清空本地操作日志？" @confirm="emit('clear')">
        <template #reference>
          <el-button type="danger" plain :disabled="logs.length === 0">清空日志</el-button>
        </template>
      </el-popconfirm>
    </div>

    <el-table :data="filteredLogs" border stripe style="width: 100%" max-height="480">
      <el-table-column label="时间" width="180">
        <template #default="{ row }">{{ formatAdminTime(row.time) }}</template>
      </el-table-column>
      <el-table-column label="级别" width="95" align="center">
        <template #default="{ row }">
          <el-tag :type="logLevelTag(row.level)" size="small">{{ row.level }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="action" label="操作" width="140" />
      <el-table-column prop="target" label="目标" min-width="160" />
      <el-table-column prop="detail" label="详情" min-width="240" />
      <el-table-column prop="operator" label="操作人" width="120" />
    </el-table>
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
</style>
