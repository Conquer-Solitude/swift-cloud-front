<!-- 收到的分享列表：表格展示与分页，支持下载、转存操作。 -->
<script setup lang="ts">
import type { ShareItem } from "../../types";
import { formatShareSize, formatShareTime, getShareId } from "../../utils/share";

defineProps<{
  list: ShareItem[];
  loading: boolean;
  page: number;
  total: number;
  pageSize: number;
}>();

const emit = defineEmits<{
  (e: "page-change", page: number): void;
  (e: "download", id: string, name?: string): void;
  (e: "save", item: ShareItem): void;
}>();
</script>

<template>
  <div v-loading="loading" class="share-list">
    <table>
      <thead><tr><th>文件名称</th><th>分享人</th><th>有效期至</th><th>操作</th></tr></thead>
      <tbody>
        <tr v-for="row in list" :key="getShareId(row)">
          <td><strong>{{ row.name }}</strong> · {{ formatShareSize(row.size) }}</td>
          <td>来自 {{ row.ownerName }}</td>
          <td>{{ formatShareTime(row.expiresAt) }}</td>
          <td>
            <el-button link type="primary" @click="emit('download', getShareId(row), row.name)">下载</el-button>
            <el-button link type="primary" @click="emit('save', row)">转存</el-button>
          </td>
        </tr>
      </tbody>
    </table>
    <el-empty v-if="!loading && !list.length" :image-size="90" description="还没有收到成员分享" />
    <el-pagination v-if="total > pageSize" :current-page="page" :page-size="pageSize" :total="total" layout="prev, pager, next" :pager-count="5" @current-change="(p: number) => emit('page-change', p)" />
  </div>
</template>
