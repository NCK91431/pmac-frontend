<template>
  <el-dialog
    :model-value="modelValue"
    title="拉取已签约客户"
    width="1080px"
    :close-on-click-modal="false"
    :close-on-press-escape="!submitting"
    :show-close="!submitting"
    @update:model-value="$emit('update:modelValue', $event)"
    @open="loadCandidates"
  >
    <div class="pull-toolbar">
      <el-input
        v-model="keyword"
        placeholder="过滤编码 / 名称"
        clearable
        style="width: 220px"
      >
        <template #prefix>
          <i class="bi bi-search" />
        </template>
      </el-input>
      <span class="toolbar-count">
        已勾选 {{ selectedRows.length }} 位{{ hiddenSelectedCount > 0
          ? `（${hiddenSelectedCount} 位被过滤隐藏）`
          : "" }}
      </span>
      <div class="toolbar-batch">
        <span class="batch-label">批量设置</span>
        <el-select
          v-model="batchUserType"
          placeholder="用户类型"
          clearable
          size="small"
          style="width: 130px"
        >
          <el-option
            v-for="item in USER_TYPE_OPTIONS"
            :key="item.value"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
        <el-select
          v-model="batchPeakValley"
          placeholder="是否峰谷"
          clearable
          size="small"
          style="width: 110px"
        >
          <el-option label="是" :value="1" />
          <el-option label="否" :value="0" />
        </el-select>
        <el-button size="small" :disabled="!canApplyBatch" @click="applyBatch">
          应用到已勾选
        </el-button>
      </div>
    </div>

    <el-table
      ref="tableRef"
      v-loading="loading"
      :data="filteredRows"
      row-key="customer_code"
      max-height="460"
      :empty-text="emptyText"
      size="small"
      @selection-change="handleSelectionChange"
    >
      <el-table-column type="selection" width="46" reserve-selection />
      <el-table-column prop="customer_code" label="电力用户编码" width="130" />
      <el-table-column
        prop="customer_name"
        label="电力用户名称"
        min-width="220"
        show-overflow-tooltip
      />
      <el-table-column label="合同期" width="200">
        <template #default="{ row }">
          {{ row.valid_from }} ~ {{ row.valid_to }}
          <span class="contract-badge">{{ row.contract_count }} 份合同</span>
        </template>
      </el-table-column>
      <el-table-column label="用户类型" width="150">
        <template #default="{ row }">
          <el-select
            v-model="row.user_type"
            placeholder="请选择"
            size="small"
            style="width: 100%"
            @change="handleUserTypeChange(row)"
          >
            <el-option
              v-for="item in USER_TYPE_OPTIONS"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
        </template>
      </el-table-column>
      <el-table-column label="是否峰谷" width="110">
        <template #default="{ row }">
          <el-switch
            v-model="row.is_peak_valley"
            :active-value="1"
            :inactive-value="0"
            :disabled="row.user_type === 'hospital'"
            @change="handlePeakValleyChange(row)"
          />
        </template>
      </el-table-column>
      <el-table-column label="地区 / 计量点" width="160">
        <template #default="{ row }">
          <el-select
            v-if="row.is_peak_valley === 1"
            v-model="row.pv_region"
            placeholder="请选择"
            size="small"
            style="width: 100%"
          >
            <el-option
              v-for="item in PV_REGION_OPTIONS"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
          <span v-else class="muted">—</span>
        </template>
      </el-table-column>
      <el-table-column label="" width="180" show-overflow-tooltip>
        <template #default="{ row }">
          <span v-if="row.error" class="row-error">{{ row.error }}</span>
        </template>
      </el-table-column>
    </el-table>

    <template #footer>
      <div class="dialog-footer">
        <span class="footer-hint">
          已勾选 {{ selectedRows.length }} 位，建档后签约状态为「已签约」{{
            invalidCount ? `；${invalidCount} 位缺少用户类型或地区` : ""
          }}
        </span>
        <el-button
          :disabled="submitting"
          @click="$emit('update:modelValue', false)"
        >
          取消
        </el-button>
        <el-button
          type="primary"
          :loading="submitting"
          :disabled="!canSubmit"
          @click="handleSubmit"
        >
          确认建档
        </el-button>
      </div>
    </template>
  </el-dialog>
</template>

<script setup>
import { computed, ref } from "vue";
import { ElMessage } from "element-plus";
import {
  listPullableFromContracts,
  createCustomer,
  USER_TYPE_OPTIONS,
  PV_REGION_OPTIONS,
} from "../api";

defineProps({
  modelValue: { type: Boolean, default: false },
});

const emit = defineEmits(["update:modelValue", "pulled"]);

const loading = ref(false);
const submitting = ref(false);
const tableRef = ref(null);
const rows = ref([]);
const keyword = ref("");
const selectedRows = ref([]);
const batchUserType = ref("");
const batchPeakValley = ref(null);

const filteredRows = computed(() => {
  const kw = keyword.value.trim().toLowerCase();
  if (!kw) return rows.value;
  return rows.value.filter(
    (row) =>
      String(row.customer_code ?? "").toLowerCase().includes(kw) ||
      String(row.customer_name ?? "").toLowerCase().includes(kw)
  );
});

const hiddenSelectedCount = computed(() => {
  const visible = new Set(filteredRows.value.map((row) => row.customer_code));
  return selectedRows.value.filter((row) => !visible.has(row.customer_code))
    .length;
});

const emptyText = computed(() =>
  keyword.value.trim() ? "无匹配的客户" : "暂无待建档的已签约客户"
);

const isRowComplete = (row) =>
  Boolean(row.user_type) && (row.is_peak_valley !== 1 || Boolean(row.pv_region));

const invalidCount = computed(
  () => selectedRows.value.filter((row) => !isRowComplete(row)).length
);

const canSubmit = computed(
  () =>
    selectedRows.value.length > 0 &&
    invalidCount.value === 0 &&
    !submitting.value
);

const canApplyBatch = computed(
  () =>
    selectedRows.value.length > 0 &&
    (Boolean(batchUserType.value) ||
      batchPeakValley.value === 0 ||
      batchPeakValley.value === 1)
);

const loadCandidates = async () => {
  loading.value = true;
  tableRef.value?.clearSelection();
  selectedRows.value = [];
  keyword.value = "";
  batchUserType.value = "";
  batchPeakValley.value = null;
  try {
    const res = await listPullableFromContracts();
    const items = res.data?.data?.items || [];
    rows.value = items.map((item) => ({
      ...item,
      user_type: "",
      is_peak_valley: 0,
      pv_region: "",
      error: "",
    }));
  } catch (error) {
    ElMessage.error(error.response?.data?.error || "获取可拉取客户失败");
    rows.value = [];
  } finally {
    loading.value = false;
  }
};

const handleSelectionChange = (selection) => {
  selectedRows.value = selection;
};

const syncPeakValley = (row) => {
  if (row.user_type === "hospital") row.is_peak_valley = 0;
  if (row.is_peak_valley !== 1) row.pv_region = "";
};

const handleUserTypeChange = (row) => {
  syncPeakValley(row);
};

const handlePeakValleyChange = (row) => {
  syncPeakValley(row);
};

const applyBatch = () => {
  selectedRows.value.forEach((row) => {
    if (batchUserType.value) row.user_type = batchUserType.value;
    if (batchPeakValley.value === 0 || batchPeakValley.value === 1) {
      row.is_peak_valley = batchPeakValley.value;
    }
    syncPeakValley(row);
  });
};

const handleSubmit = async () => {
  if (!canSubmit.value) return;

  submitting.value = true;
  let created = 0;
  let skipped = 0;
  const failed = [];
  const failedRows = [];

  for (const row of [...selectedRows.value]) {
    row.error = "";
    try {
      await createCustomer({
        customer_code: row.customer_code,
        customer_name: row.customer_name,
        user_type: row.user_type,
        is_peak_valley: row.is_peak_valley,
        pv_region: row.is_peak_valley === 1 ? row.pv_region : null,
        signed_status: "signed",
        has_storage: 0,
        has_pv: 0,
        storage_capacity_mwh: null,
        storage_power_mw: null,
        pv_capacity_mw: null,
        pv_grid_type: null,
      });
      created += 1;
      rows.value = rows.value.filter(
        (item) => item.customer_code !== row.customer_code
      );
    } catch (error) {
      const status = error.response?.status;
      const message = error.response?.data?.error || "建档失败，请重试";
      if (status === 409) {
        skipped += 1;
        rows.value = rows.value.filter(
          (item) => item.customer_code !== row.customer_code
        );
      } else {
        row.error = message;
        failed.push(row.customer_code);
        failedRows.push(row);
      }
    }
  }

  submitting.value = false;

  tableRef.value?.clearSelection();
  failedRows.forEach((row) => {
    tableRef.value?.toggleRowSelection(row, true);
  });

  if (created > 0 || skipped > 0) emit("pulled");

  if (failed.length === 0) {
    ElMessage.success(
      `建档完成：新增 ${created} 位${skipped ? `，跳过 ${skipped} 位已存在` : ""}`
    );
    emit("update:modelValue", false);
  } else {
    ElMessage.warning(
      `新增 ${created} 位，${failed.length} 位失败，请查看行内提示后重试`
    );
  }
};
</script>

<style scoped>
.pull-toolbar {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
  flex-wrap: wrap;
}

.toolbar-count {
  font-size: 12.5px;
  color: #4b5563;
}

.toolbar-batch {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 8px;
}

.batch-label {
  font-size: 12px;
  color: #909399;
}

.contract-badge {
  margin-left: 6px;
  padding: 0 6px;
  border-radius: 999px;
  background: #f1f5f9;
  color: #64748b;
  font-size: 11px;
}

.muted {
  color: #c0c4cc;
}

.row-error {
  font-size: 12px;
  color: #f56c6c;
}

.dialog-footer {
  display: flex;
  align-items: center;
  gap: 10px;
}

.footer-hint {
  margin-right: auto;
  font-size: 12px;
  color: #909399;
}
</style>
