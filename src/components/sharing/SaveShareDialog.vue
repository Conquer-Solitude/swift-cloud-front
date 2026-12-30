<!-- 转存弹窗：填写目标目录 ID 与保存名称，提交转存。 -->
<script setup lang="ts">
const visible = defineModel<boolean>({ required: true });

defineProps<{
  form: { shareId: string; parentId: string; name: string };
  saving: boolean;
}>();

const emit = defineEmits<{ (e: "submit"): void }>();
</script>

<template>
  <el-dialog v-model="visible" title="转存文件到网盘" width="460px" destroy-on-close>
    <el-form :model="form" label-width="90px">
      <el-form-item label="目标目录ID" required>
        <el-input v-model="form.parentId" placeholder="默认当前目录 (root)" />
      </el-form-item>
      <el-form-item label="保存名称" required>
        <el-input v-model="form.name" placeholder="请输入保存后的文件名" clearable />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button type="primary" :loading="saving" @click="emit('submit')">确认转存</el-button>
    </template>
  </el-dialog>
</template>
