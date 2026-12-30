<!-- 新建文件夹弹窗：输入名称并提交创建。 -->
<script setup lang="ts">
const visible = defineModel<boolean>({ required: true });
const name = defineModel<string>("name", { required: true });

defineProps<{
  submitting: boolean;
  locationLabel: string;
}>();

const emit = defineEmits<{ (e: "submit"): void }>();
</script>

<template>
  <el-dialog v-model="visible" title="新建文件夹" width="420px">
    <el-form @submit.prevent="emit('submit')">
      <el-form-item label="当前位置">
        <span>{{ locationLabel }}</span>
      </el-form-item>
      <el-form-item label="名称">
        <el-input v-model="name" placeholder="请输入文件夹名称" autofocus />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button type="primary" :loading="submitting" @click="emit('submit')">
        创建
      </el-button>
    </template>
  </el-dialog>
</template>
