<!-- 调整用户存储配额弹窗：快捷配额、数值输入与单位选择（GB/MB/B），实时折算字节数并提示低于已用空间的警告。 -->
<script setup lang="ts">
import type { AdminUser, QuotaUnit } from "../../types";
import { formatAdminBytes } from "../../utils/admin";

const visible = defineModel<boolean>({ required: true });

defineProps<{
  target: AdminUser | null;
  unit: QuotaUnit;
  inputValue: number;
  saving: boolean;
  presets: { label: string; bytes: number }[];
  computedBytes: number;
}>();

const emit = defineEmits<{
  (e: "update:unit", unit: QuotaUnit): void;
  (e: "update:inputValue", value: number): void;
  (e: "unit-change", unit: QuotaUnit): void;
  (e: "apply-preset", bytes: number): void;
  (e: "save"): void;
}>();

function onInput(v: number | undefined) {
  emit("update:inputValue", Number(v ?? 0));
}
</script>

<template>
  <el-dialog v-model="visible" title="调整用户存储配额" width="480px" destroy-on-close>
    <el-form v-if="target" label-width="96px">
      <el-form-item label="目标账号">
        <span>{{ target.username }} ({{ target.id }})</span>
      </el-form-item>
      <el-form-item label="当前占用">
        <span>
          已用 {{ formatAdminBytes(target.usedBytes) }} + 预留 {{ formatAdminBytes(target.reservedBytes) }}
          / 原配额 {{ formatAdminBytes(target.quotaBytes) }}
        </span>
      </el-form-item>
      <el-form-item label="快捷配额">
        <div class="preset-group">
          <el-button
            v-for="preset in presets"
            :key="preset.label"
            size="small"
            @click="emit('apply-preset', preset.bytes)"
          >
            {{ preset.label }}
          </el-button>
        </div>
      </el-form-item>
      <el-form-item label="新配额">
        <div class="quota-input-row">
          <el-input-number
            :model-value="inputValue"
            :min="0"
            :precision="unit === 'B' ? 0 : 2"
            :step="unit === 'B' ? 1024 : 1"
            style="flex: 1"
            @update:model-value="onInput"
          />
          <el-select :model-value="unit" style="width: 90px" @change="(u: QuotaUnit) => { emit('update:unit', u); emit('unit-change', u) }">
            <el-option label="GB" value="GB" />
            <el-option label="MB" value="MB" />
            <el-option label="Bytes" value="B" />
          </el-select>
        </div>
        <div class="cell-sub" style="margin-top: 6px">
          折合精确字节数：{{ computedBytes.toLocaleString() }} B ({{ formatAdminBytes(computedBytes) }})
        </div>
        <div
          v-if="computedBytes < (target.usedBytes + target.reservedBytes)"
          class="warn-text"
        >
          提示：新配额低于当前已用与预留空间之和，用户将无法继续上传。
        </div>
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button type="primary" :loading="saving" @click="emit('save')">保存配额</el-button>
    </template>
  </el-dialog>
</template>

<style scoped>
.preset-group {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.quota-input-row {
  display: flex;
  gap: 8px;
  width: 100%;
}

.cell-sub {
  font-size: 12px;
  color: #909399;
  margin-top: 2px;
}

.warn-text {
  margin-top: 6px;
  font-size: 12px;
  color: #e6a23c;
  line-height: 1.4;
}
</style>
