<!-- 管理后台-存储统计可视化面板：展示全局存储占用（已用/预留/剩余配额）与各类资源数量对比条形图（纯 CSS，不引入图表依赖）。 -->
<script setup lang="ts">
import { computed } from "vue";
import type { AdminStats } from "../../types";
import { formatAdminBytes } from "../../utils/admin";

const props = defineProps<{
  stats: AdminStats | null;
  loading: boolean;
  error: string;
}>();

const quotaTotal = computed(() => Math.max(0, props.stats?.totalQuotaBytes || 0));
const used = computed(() => Math.max(0, props.stats?.totalUsedBytes || 0));
const reserved = computed(() => Math.max(0, props.stats?.totalReservedBytes || 0));
const usedPercent = computed(() => (quotaTotal.value ? Math.min(100, Math.round((used.value / quotaTotal.value) * 100)) : 0));
const reservedPercent = computed(() =>
  quotaTotal.value ? Math.min(100 - usedPercent.value, Math.round((reserved.value / quotaTotal.value) * 100)) : 0
);
const freeBytes = computed(() => Math.max(0, quotaTotal.value - used.value - reserved.value));

const bars = computed(() => {
  const s = props.stats;
  if (!s) return [] as { label: string; value: number; color: string }[];
  return [
    { label: "用户数", value: s.userCount, color: "#2563eb" },
    { label: "启用用户", value: s.enabledUserCount, color: "#38bdf8" },
    { label: "文件数", value: s.fileCount, color: "#10b981" },
    { label: "文件夹数", value: s.folderCount, color: "#f59e0b" },
    { label: "回收站条目", value: s.trashCount, color: "#94a3b8" },
    { label: "物理对象数", value: s.objectCount, color: "#8b5cf6" },
    { label: "分享数", value: s.shareCount, color: "#ec4899" },
    { label: "传输任务", value: s.taskCount, color: "#0ea5e9" },
    { label: "活跃任务", value: s.activeTaskCount, color: "#ef4444" },
  ];
});
const maxBar = computed(() => Math.max(1, ...bars.value.map((b) => b.value)));
</script>

<template>
  <div class="stats-panel" v-loading="loading">
    <el-alert v-if="error" :title="`统计加载失败：${error}`" type="warning" :closable="false" show-icon style="margin-bottom: 14px" />
    <template v-if="stats">
      <div class="storage-summary">
        <div class="summary-title">全局存储占用</div>
        <div class="storage-bar">
          <div class="seg used" :style="{ width: usedPercent + '%' }" />
          <div class="seg reserved" :style="{ width: reservedPercent + '%' }" />
        </div>
        <div class="summary-legend">
          <span><i class="dot used" />已用 {{ formatAdminBytes(used) }}（{{ usedPercent }}%）</span>
          <span><i class="dot reserved" />传输预留 {{ formatAdminBytes(reserved) }}</span>
          <span><i class="dot free" />剩余配额 {{ formatAdminBytes(freeBytes) }}</span>
          <span class="total">总配额 {{ formatAdminBytes(quotaTotal) }}</span>
        </div>
      </div>

      <div class="chart-title">资源数量统计</div>
      <div class="bar-chart">
        <div v-for="b in bars" :key="b.label" class="bar-row">
          <span class="bar-label">{{ b.label }}</span>
          <div class="bar-track">
            <div class="bar-fill" :style="{ width: Math.max(b.value > 0 ? 2 : 0, (b.value / maxBar) * 100) + '%', background: b.color }" />
          </div>
          <span class="bar-value">{{ b.value }}</span>
        </div>
      </div>
    </template>
    <el-empty v-else-if="!loading && !error" description="暂无统计数据" />
  </div>
</template>

<style scoped>
.stats-panel {
  min-height: 120px;
}
.storage-summary {
  background: #f8fafc;
  border: 1px solid #e2eaf5;
  border-radius: 10px;
  padding: 14px 16px;
  margin-bottom: 18px;
}
.summary-title,
.chart-title {
  font-size: 14px;
  font-weight: 600;
  color: #303133;
  margin-bottom: 10px;
}
.storage-bar {
  display: flex;
  height: 16px;
  border-radius: 8px;
  overflow: hidden;
  background: #e2e8f0;
}
.seg.used {
  background: #2563eb;
}
.seg.reserved {
  background: #38bdf8;
}
.summary-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  margin-top: 10px;
  font-size: 12px;
  color: #606266;
}
.summary-legend .total {
  margin-left: auto;
  font-weight: 600;
}
.dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  margin-right: 5px;
}
.dot.used {
  background: #2563eb;
}
.dot.reserved {
  background: #38bdf8;
}
.dot.free {
  background: #e2e8f0;
}
.bar-chart {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.bar-row {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 13px;
}
.bar-label {
  width: 96px;
  text-align: right;
  color: #606266;
}
.bar-track {
  flex: 1;
  height: 14px;
  background: #f1f5f9;
  border-radius: 7px;
  overflow: hidden;
}
.bar-fill {
  height: 100%;
  border-radius: 7px;
  transition: width 0.3s ease;
}
.bar-value {
  width: 64px;
  font-weight: 600;
  color: #303133;
}
</style>
