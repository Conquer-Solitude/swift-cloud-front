<!-- 回收站页面：展示已删除项目，支持刷新、恢复与彻底删除。 -->
<script setup lang="ts">
import type { FileItem } from "../types";
import { formatBytes, formatTime } from "../utils/format";

defineProps<{
  trash: FileItem[];
  loading: boolean;
}>();

const emit = defineEmits<{
  (e: "refresh"): void;
  (e: "restore", row: FileItem): void;
  (e: "purge", row: FileItem): void;
}>();
</script>

<template>
  <section class="panel">
    <div class="panel-bar">
      <div class="trash-tip">回收站中的项目可恢复至原目录，彻底删除后将释放配额。</div>
      <el-button @click="emit('refresh')">刷新</el-button>
    </div>

    <el-table
      :data="trash"
      v-loading="loading"
      class="file-table"
      empty-text="回收站为空"
    >
      <el-table-column prop="name" label="名称" min-width="240" />
      <el-table-column label="类型" width="96">
        <template #default="{ row }">
          <el-tag size="small" :type="row.kind === 'FOLDER' ? 'warning' : 'info'" effect="plain">
            {{ row.kind === "FOLDER" ? "文件夹" : "文件" }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="大小" width="120">
        <template #default="{ row }">
          {{ row.kind === "FOLDER" ? "-" : formatBytes(row.size) }}
        </template>
      </el-table-column>
      <el-table-column label="删除时间" width="170">
        <template #default="{ row }">{{ formatTime(row.deletedAt || row.updatedAt) }}</template>
      </el-table-column>
      <el-table-column label="操作" width="170" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="emit('restore', row)">恢复</el-button>
          <el-button link type="danger" @click="emit('purge', row)">彻底删除</el-button>
        </template>
      </el-table-column>
    </el-table>
  </section>
</template>

<style scoped>
.panel-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;
  flex-wrap: wrap;
}

.trash-tip {
  font-size: 13px;
  color: #64748b;
}

.file-table {
  width: 100%;
}
</style>
