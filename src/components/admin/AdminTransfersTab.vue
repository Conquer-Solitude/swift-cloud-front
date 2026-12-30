<!-- 管理后台-传输任务标签页：筛选工具栏、批量清理按钮、任务表格（状态、进度、详情、清理）与分页。 -->
<script setup lang="ts">
import type { AdminTransferTask } from "../../types";
import {
  calcTransferPercent,
  canCleanTransfer,
  formatAdminBytes,
  formatAdminTime,
  transferStateLabel,
  transferStateTag,
} from "../../utils/admin";

defineProps<{
  filteredTransfers: AdminTransferTask[];
  transfersLoading: boolean;
  batchCleaning: boolean;
  transferBusy: Record<string, boolean>;
  transferFilter: { keyword: string; state: string };
  cleanableTransfers: AdminTransferTask[];
  transferPage: number;
  transferPageSize: number;
  transferTotal: number;
}>();

const emit = defineEmits<{
  (e: "load-transfers"): void;
  (e: "clean-all"): void;
  (e: "open-detail", row: AdminTransferTask): void;
  (e: "clean", row: AdminTransferTask): void;
  (e: "page-change", page: number): void;
  (e: "size-change", size: number): void;
}>();
</script>

<template>
  <div>
    <div class="toolbar">
      <el-input
        v-model="transferFilter.keyword"
        placeholder="筛选文件名、任务 ID 或用户"
        clearable
        style="width: 240px"
      />
      <el-select v-model="transferFilter.state" style="width: 150px">
        <el-option label="全部状态" value="ALL" />
        <el-option label="上传中" value="UPLOADING" />
        <el-option label="已暂停" value="PAUSED" />
        <el-option label="已完成" value="COMPLETED" />
        <el-option label="已取消" value="CANCELED" />
        <el-option label="已过期" value="EXPIRED" />
      </el-select>
      <el-button :loading="transfersLoading" @click="emit('load-transfers')">刷新任务</el-button>
      <el-button
        type="danger"
        plain
        :disabled="cleanableTransfers.length === 0 || batchCleaning"
        :loading="batchCleaning"
        @click="emit('clean-all')"
      >
        批量清理可清理任务 ({{ cleanableTransfers.length }})
      </el-button>
    </div>

    <el-table :data="filteredTransfers" v-loading="transfersLoading" border stripe style="width: 100%">
      <el-table-column label="任务 / 文件" min-width="220">
        <template #default="{ row }">
          <div class="cell-primary">{{ row.name || '(未命名)' }}</div>
          <div class="cell-sub">
            ID: {{ row.id }}
            <span v-if="row.username || row.userId"> · 用户: {{ row.username || row.userId }}</span>
          </div>
        </template>
      </el-table-column>

      <el-table-column label="状态" width="120" align="center">
        <template #default="{ row }">
          <el-tag :type="transferStateTag(row.state)" size="small">
            {{ transferStateLabel(row.state) }}
          </el-tag>
        </template>
      </el-table-column>

      <el-table-column label="传输进度" min-width="230">
        <template #default="{ row }">
          <el-progress
            :percentage="calcTransferPercent(row)"
            :status="row.state === 'COMPLETED' ? 'success' : canCleanTransfer(row.state) ? 'exception' : undefined"
            :stroke-width="10"
          />
          <div class="cell-sub">
            {{ formatAdminBytes(row.confirmedBytes) }} / {{ formatAdminBytes(row.size) }}
            <span v-if="row.totalChunks">
              · 分片 {{ row.completedChunks ? row.completedChunks.length : 0 }}/{{ row.totalChunks }}
            </span>
          </div>
        </template>
      </el-table-column>

      <el-table-column label="更新时间" width="180">
        <template #default="{ row }">
          {{ formatAdminTime(row.updatedAt || row.createdAt) }}
        </template>
      </el-table-column>

      <el-table-column label="操作" width="160" fixed="right" align="center">
        <template #default="{ row }">
          <el-button size="small" link type="primary" @click="emit('open-detail', row)">
            详情
          </el-button>
          <el-popconfirm
            v-if="canCleanTransfer(row.state)"
            title="确认清理该已取消/已过期任务？"
            confirm-button-text="清理"
            cancel-button-text="取消"
            @confirm="emit('clean', row)"
          >
            <template #reference>
              <el-button
                size="small"
                link
                type="danger"
                :loading="Boolean(transferBusy[row.id])"
              >
                清理
              </el-button>
            </template>
          </el-popconfirm>
          <el-tooltip v-else content="仅允许清理已取消或已过期任务，禁止删除活跃任务" placement="top">
            <span>
              <el-button size="small" link disabled>清理</el-button>
            </span>
          </el-tooltip>
        </template>
      </el-table-column>
    </el-table>

    <div class="pager">
      <el-pagination
        :current-page="transferPage"
        :page-size="transferPageSize"
        :page-sizes="[10, 20, 50, 100]"
        :total="transferTotal"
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
