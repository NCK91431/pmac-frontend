<template>
  <el-card shadow="never" class="section-card" v-loading="loading">
    <template #header>
      <div class="card-head">
        <div class="head-main">
          <div class="title-row">
            <span class="card-title">售电成本侧月度分摊及返还电价</span>
            <el-tag
              type="info"
              size="small"
              effect="light"
              class="scope-tag scope-global"
            >
              全局配置
            </el-tag>
            <span class="unit-hint">单位：元/MWh</span>
          </div>
        </div>
        <div class="head-actions">
          <template v-if="editing">
            <el-button size="small" @click="cancelEdit">取消</el-button>
            <el-button
              type="primary"
              size="small"
              :loading="saving"
              @click="save"
            >
              保存
            </el-button>
          </template>
          <el-button
            v-else
            type="primary"
            plain
            size="small"
            @click="startEdit"
          >
            <i class="bi bi-pencil" />修改
          </el-button>
        </div>
      </div>
    </template>

    <div class="adjust-grid">
      <div v-for="index in 12" :key="index" class="adjust-item">
        <label>{{ index }} 月</label>
        <el-input-number
          v-if="editing"
          v-model="draft[index - 1]"
          :min="0"
          :step="0.01"
          :precision="2"
          size="small"
          controls-position="right"
          style="width: 100%"
        />
        <span v-else class="adjust-value">{{
          displayValue(draft[index - 1])
        }}</span>
      </div>
    </div>

    <p class="adjust-note">
      <span v-if="updatedAt">最近更新：{{ updatedAt }}</span>
      <span v-else>尚未配置，当前按默认 0 计算</span>
    </p>
  </el-card>
</template>

<script setup>
import { onMounted, ref } from "vue";
import { ElMessage } from "element-plus";
import { getCostMonthlyAdjust, saveCostMonthlyAdjust } from "../api";

const draft = ref(new Array(12).fill(0));
const savedMonths = ref(new Array(12).fill(0));
const editing = ref(false);
const loading = ref(false);
const saving = ref(false);
const updatedAt = ref("");

const displayValue = (value) => {
  const number = Number(value);
  return Number.isFinite(number) ? number.toFixed(2) : "0.00";
};

const normalize = (months) => {
  const list = Array.isArray(months) ? months : [];
  return Array.from({ length: 12 }, (_, index) => {
    const value = Number(list[index]);
    return Number.isFinite(value) ? Math.max(0, value) : 0;
  });
};

const load = async () => {
  loading.value = true;
  try {
    const res = await getCostMonthlyAdjust();
    const data = res.data?.data || {};
    draft.value = normalize(data.value?.months);
    savedMonths.value = [...draft.value];
    editing.value = false;
    updatedAt.value = data.updated_at || "";
  } catch (err) {
    ElMessage.error(
      err.response?.data?.error || err.message || "加载月度分摊及返还电价失败",
    );
  } finally {
    loading.value = false;
  }
};

const startEdit = () => {
  draft.value = [...savedMonths.value];
  editing.value = true;
};

const cancelEdit = () => {
  draft.value = [...savedMonths.value];
  editing.value = false;
};

const save = async () => {
  const months = draft.value.map((value) => {
    const number = Number(value);
    return Number.isFinite(number) ? Math.max(0, number) : 0;
  });
  saving.value = true;
  try {
    const res = await saveCostMonthlyAdjust({ months });
    const data = res.data?.data || {};
    draft.value = normalize(data.value?.months);
    savedMonths.value = [...draft.value];
    editing.value = false;
    updatedAt.value = data.updated_at || "";
    ElMessage.success("月度分摊及返还电价已保存");
  } catch (err) {
    ElMessage.error(
      err.response?.data?.error || err.message || "保存月度分摊及返还电价失败",
    );
  } finally {
    saving.value = false;
  }
};

onMounted(load);
</script>

<style scoped>
.card-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.head-main {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.title-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.unit-hint {
  font-size: 12px;
  color: #94a3b8;
}

.card-title {
  font-size: 15px;
  font-weight: 600;
  color: #1f2937;
}

.head-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: none;
}

.adjust-grid {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  gap: 8px;
}

.adjust-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  padding: 7px 8px;
  border: 1px solid #eef2f7;
  border-radius: 7px;
  background: #f8fafc;
  transition:
    border-color 0.15s ease,
    background 0.15s ease;
}

.adjust-item:hover {
  border-color: #c7d7ee;
  background: #f4f8ff;
}

.adjust-item label {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 11.5px;
  font-weight: 500;
  color: #64748b;
}

.adjust-item :deep(.el-input__inner) {
  text-align: right;
  font-variant-numeric: tabular-nums;
}

.adjust-value {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  height: 24px;
  font-size: 12.5px;
  font-weight: 600;
  color: #1f2937;
  font-variant-numeric: tabular-nums;
}

.adjust-note {
  margin: 12px 0 0;
  padding-top: 12px;
  border-top: 1px dashed #e2e8f0;
  font-size: 12px;
  color: #98a2b3;
}
</style>
