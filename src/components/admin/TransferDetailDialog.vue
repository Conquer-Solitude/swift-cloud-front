<!-- 传输任务详情弹窗：以描述列表展示任务快照信息。 -->
<script setup lang="ts">
import type { AdminTransferTask } from "../../types";
import {
  formatAdminBytes,
  formatAdminTime,
  transferStateLabel,
  transferStateTag,
} from "../../utils/admin";

const visible = defineModel<boolean>({ required: true });

defineProps<{ transfer: AdminTransferTask | null }>();
</script>

<template>
  <el-dialog v-model="visible" title="传输任务快照" width="560px" destroy-on-close>
    <el-descriptions v-if="transfer" :column="2" border size="small">
      <el-descriptions-item label="任务 ID" :span="2">{{ transfer.id }}</el-descriptions-item>
      <el-descriptions-item label="文件名" :span="2">{{ transfer.name }}</el-descriptions-item>
      <el-descriptions-item label="状态">
        <el-tag :type="transferStateTag(transfer.state)" size="small">
          {{ transferStateLabel(transfer.state) }}
        </el-tag>
      </el-descriptions-item>
      <el-descriptions-item label="所属用户">
        {{ transfer.username || transfer.userId || '-' }}
      </el-descriptions-item>
      <el-descriptions-item label="文件大小">{{ formatAdminBytes(transfer.size) }}</el-descriptions-item>
      <el-descriptions-item label="已确认字节">{{ formatAdminBytes(transfer.confirmedBytes) }}</el-descriptions-item>
      <el-descriptions-item label="分片大小">{{ formatAdminBytes(transfer.chunkSize || 0) }}</el-descriptions-item>
      <el-descriptions-item label="分片进度">
        {{ transfer.completedChunks ? transfer.completedChunks.length : 0 }} / {{ transfer.totalChunks || 0 }}
      </el-descriptions-item>
      <el-descriptions-item label="更新时间">{{ formatAdminTime(transfer.updatedAt || transfer.createdAt) }}</el-descriptions-item>
      <el-descriptions-item label="过期时间">{{ formatAdminTime(transfer.expiresAt) }}</el-descriptions-item>
    </el-descriptions>
    <template #footer>
      <el-button @click="visible = false">关闭</el-button>
    </template>
  </el-dialog>
</template>
