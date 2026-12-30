<!-- 传输中心页面：上传任务表格（进度、状态、暂停/取消/重选续传）与分页，业务逻辑来自 useTransferUpload。 -->
<script setup lang="ts">
import { toRef } from "vue";
import { TRANSFER_STATE_LABELS, useTransferUpload } from "../composables/useTransferUpload";
import type { UploadTask } from "../types";

const props = defineProps<{ parentId: string }>();
const emit = defineEmits<{ (e: "refresh"): void }>();

const {
  page,
  total,
  loading,
  picker,
  jobs,
  locked,
  table,
  load,
  choose,
  picked,
  control,
} = useTransferUpload(toRef(props, "parentId"), () => emit("refresh"));

const labels = TRANSFER_STATE_LABELS;

function percent(t: UploadTask) {
  if (t.state === "COMPLETED") return 100;
  return t.size ? Math.min(100, Math.floor((t.confirmedBytes / t.size) * 100)) : 0;
}

function bytes(n: number) {
  const i = n ? Math.min(4, Math.floor(Math.log(n) / Math.log(1024))) : 0;
  return `${(n / 1024 ** i).toFixed(i ? 2 : 0)} ${["B", "KB", "MB", "GB", "TB"][i]}`;
}
</script>

<template>
  <section class="transfer">
    <div class="toolbar">
      <strong>上传任务</strong>
      <input ref="picker" type="file" hidden @change="picked" />
      <el-button type="primary" @click="choose()">上传文件</el-button>
      <el-button :loading="loading" @click="load()">刷新</el-button>
    </div>

    <el-table :data="table" row-key="id" empty-text="暂无上传任务">
      <el-table-column prop="name" label="文件名" min-width="180" show-overflow-tooltip />
      <el-table-column label="上传进度" min-width="210">
        <template #default="{ row }">
          <el-progress
            :percentage="percent(row)"
            :status="row.state === 'COMPLETED' ? 'success' : undefined"
            :stroke-width="8"
          />
          <small>{{ bytes(row.confirmedBytes) }} / {{ bytes(row.size) }}</small>
        </template>
      </el-table-column>
      <el-table-column label="状态" width="120">
        <template #default="{ row }">
          <el-tag
            :type="row.state === 'COMPLETED' ? 'success' :
              row.state === 'PAUSED' ? 'warning' :
              row.state === 'UPLOADING' ? 'primary' : 'info'"
          >
            {{ jobs.get(row.id)?.stage ||
              (row.state === 'UPLOADING' ? '等待续传' : labels[row.state] || row.state) }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="210" fixed="right">
        <template #default="{ row }">
          <template v-if="['UPLOADING', 'PAUSED'].includes(row.state)">
            <el-button
              v-if="row.state === 'UPLOADING'"
              link type="primary"
              :disabled="locked.has(row.id)"
              @click="control(row, 'PAUSE')"
            >暂停</el-button>
            <el-button
              v-if="!jobs.has(row.id)"
              link type="primary"
              :disabled="locked.has(row.id)"
              @click="choose(row)"
            >重选续传</el-button>
            <el-button
              link type="danger"
              :disabled="locked.has(row.id)"
              @click="control(row, 'CANCEL')"
            >取消</el-button>
          </template>
          <span v-else>—</span>
        </template>
      </el-table-column>
    </el-table>

    <el-pagination
      v-if="total > 20"
      class="pagination"
      layout="total, prev, pager, next"
      :current-page="page"
      :page-size="20"
      :total="total"
      @current-change="load"
    />
  </section>
</template>

<style scoped>
.transfer {
  padding: 20px;
  background: var(--el-bg-color);
  border-radius: 12px;
}
.toolbar {
  display: flex;
  align-items: center;
  margin-bottom: 18px;
}
.toolbar strong {
  flex: 1;
  font-size: 18px;
}
small {
  color: var(--el-text-color-secondary);
  font-size: 12px;
}
.pagination {
  justify-content: flex-end;
  margin-top: 20px;
}
</style>
