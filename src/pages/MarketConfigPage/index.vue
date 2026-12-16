<template>
  <div class="market-config-page">
    <PageHeader
      title="参数配置"
      subtitle="配置签约指导所需的全局参数与基础数据"
      icon="bi bi-sliders"
    >
      <template #actions>
        <el-tag type="info" effect="plain" size="small">
          曲线年份 {{ yearRange.start }}–{{ yearRange.end }}
        </el-tag>
      </template>
    </PageHeader>

    <!-- 全局配置：尖峰平谷时段 -->
    <el-card shadow="never" class="section-card segment-card">
      <template #header>
        <div class="card-head">
          <span class="card-title">尖峰平谷时段</span>
          <el-tag type="info" size="small" effect="light" class="scope-tag scope-global">全局配置</el-tag>
          <span class="card-desc">
            保存后作为签约指导所有测算的时段划分依据
          </span>
          <div class="segment-actions">
            <template v-if="editing">
              <el-button size="small" @click="cancelEdit">取消</el-button>
              <el-button
                type="primary"
                size="small"
                :loading="configStore.saving"
                :disabled="poolHours.length > 0"
                @click="handleSaveSegment"
              >
                保存
              </el-button>
            </template>
            <el-button v-else type="primary" plain size="small" @click="startEdit">
              <i class="bi bi-pencil" />修改
            </el-button>
          </div>
        </div>
      </template>

      <div class="pool-block">
        <div class="pool-head">
          <span class="pool-title">待分配时段池</span>
          <el-tag size="small" effect="plain" type="info">
            {{ poolHours.length }} 个待分配
          </el-tag>
          <span v-if="editing" class="pool-hint">
            点击时段后再点击下方时段组，或直接拖拽到时段组
          </span>
        </div>
        <div class="pool-tags">
          <template v-if="poolHours.length">
            <el-tag
              v-for="hour in poolHours"
              :key="hour"
              :class="['hour-tag', { selectable: editing, selected: selectedHour === hour }]"
              :effect="selectedHour === hour ? 'dark' : 'plain'"
              :draggable="editing"
              @click="handlePoolClick(hour)"
              @dragstart="handleDragStart(hour)"
            >
              {{ hour }} 时
            </el-tag>
          </template>
          <span v-else class="pool-empty">全部时段已分配完成</span>
        </div>
      </div>

      <div class="segment-grid">
        <div
          v-for="meta in SEGMENT_META"
          :key="meta.key"
          class="segment-box"
          :class="{ droppable: editing && selectedHour !== null }"
          :style="{ '--seg-color': meta.color, '--seg-bg': meta.bg }"
          @click="assignTo(meta.key)"
          @dragover.prevent
          @drop="handleDrop(meta.key)"
        >
          <div class="segment-head">
            <span class="segment-dot" />
            <span class="segment-name">{{ meta.label }}时段</span>
            <span class="segment-count">{{ draft[meta.key].length }} 个</span>
          </div>
          <div class="segment-tags">
            <el-tag
              v-for="hour in draft[meta.key]"
              :key="hour"
              :closable="editing"
              :disable-transitions="true"
              effect="light"
              class="hour-tag assigned"
              :style="{ color: meta.color, borderColor: meta.color, background: meta.bg }"
              @close="removeHour(meta.key, hour)"
            >
              {{ hour }} 时
            </el-tag>
            <span v-if="!draft[meta.key].length" class="segment-empty">暂无</span>
          </div>
        </div>
      </div>

      <p class="segment-note">
        <template v-if="editing">
          保存前需将 24 个时段全部分配完毕；已分配时段需先在对应组内删除才会回到待分配时段池。
        </template>
        <template v-else>
          当前为只读视图，点击右上角「修改」后方可调整时段划分。
          <span v-if="configStore.updatedAt">最近更新：{{ configStore.updatedAt }}</span>
        </template>
      </p>
    </el-card>

    <SigningParamsCard />

    <BaseCurveCard />

    <CostMonthlyAdjustCard />

    <CurveImportCard />

    <CustomBilateralCurveCard />

    <!-- 日前电价同步 -->
    <el-card shadow="never" class="section-card">
      <template #header>
        <div class="card-head">
          <span class="card-title">日前电价同步</span>
          <el-tag type="success" size="small" effect="light">原始数据</el-tag>
          <span class="card-desc">已存在日期自动跳过，仅补缺失日期</span>
          <router-link class="card-link" to="/signing-guidance/spot-price">
            <i class="bi bi-graph-up" />查看日前电价分析
            <i class="bi bi-arrow-right" />
          </router-link>
        </div>
      </template>

      <div class="sync-stats">
        <div class="stat-item">
          <span class="stat-label">已同步至</span>
          <b class="stat-value">
            {{ status.latest_date || "暂无数据" }}
          </b>
        </div>
        <div class="stat-item">
          <span class="stat-label">已存天数 / 应存天数</span>
          <b class="stat-value">
            {{ status.total_days }}
            <small>/ {{ status.expected_days }} 天</small>
          </b>
        </div>
        <div class="stat-item">
          <span class="stat-label">缺失天数</span>
          <b class="stat-value" :class="{ 'is-warn': missingDays > 0 }">
            {{ missingDays }}
            <small>天</small>
          </b>
        </div>
      </div>

      <div class="sync-toolbar">
        <span class="toolbar-note">同步年份</span>
        <el-select
          v-model="year"
          style="width: 110px"
          @change="handleYearChange"
        >
          <el-option
            v-for="item in yearOptions"
            :key="item"
            :label="`${item} 年`"
            :value="item"
          />
        </el-select>
        <el-date-picker
          v-model="pullRange"
          type="daterange"
          value-format="YYYY-MM-DD"
          range-separator="至"
          start-placeholder="开始日期"
          end-placeholder="结束日期"
          :clearable="false"
          :disabled-date="disabledDate"
          style="width: 300px"
        />
        <el-button
          type="primary"
          :loading="pulling"
          :disabled="missingInRange === 0"
          @click="handlePull"
        >
          <i class="bi bi-cloud-arrow-down" />拉取缺失日期
        </el-button>
        <span class="toolbar-note">
          已拉取日期不可重复选择；数据源：第三方 · 日前（dataType=2），单日 24 点齐全才写入
        </span>
      </div>

      <div class="daily-list-block">
        <div class="daily-list-head">
          <span class="coverage-title">已拉取数据</span>
          <el-select
            v-model="dailyMonth"
            placeholder="选择月份"
            size="small"
            style="width: 150px"
            @change="handleMonthChange"
          >
            <el-option
              v-for="item in monthOptions"
              :key="item.month"
              :label="item.label"
              :value="item.month"
            />
          </el-select>
          <el-tag type="info" size="small" effect="plain">
            共 {{ dailyTotal }} 天
          </el-tag>
          <span class="card-desc">
            24 点原始日前电价（元/MWh），按日期倒序；选择月份后展示该月全部日期
          </span>
        </div>

        <div class="complete-months">
          <span class="complete-label">完整拉取的月份</span>
          <template v-if="completeMonths.length">
            <el-tag
              v-for="item in completeMonths"
              :key="item.month"
              type="success"
              size="small"
              effect="light"
            >
              {{ item.month }}月
            </el-tag>
          </template>
          <span v-else class="complete-empty">暂无完整月份</span>
        </div>

        <el-table
          v-loading="dailyLoading"
          :data="dailyRows"
          size="small"
          border
          class="daily-table"
          empty-text="暂无已拉取数据"
        >
          <el-table-column prop="date" label="用电日期" width="112" fixed />
          <el-table-column
            v-for="hour in 24"
            :key="hour"
            :label="padHour(hour - 1)"
            width="62"
            align="right"
          >
            <template #default="{ row }">
              {{ formatPrice(row.prices[hour - 1]) }}
            </template>
          </el-table-column>
          <el-table-column label="日均价" width="88" align="right">
            <template #default="{ row }">{{ row.avg_price.toFixed(2) }}</template>
          </el-table-column>
          <el-table-column label="最高 / 最低" width="118" align="right">
            <template #default="{ row }">
              {{ row.max_price.toFixed(1) }} / {{ row.min_price.toFixed(1) }}
            </template>
          </el-table-column>
          <el-table-column prop="source" label="来源" width="96" />
        </el-table>
      </div>
    </el-card>

    <!-- 成本侧电量明细 -->
    <CostEnergyImportCard />

  </div>
</template>

<script setup>
import { computed, onMounted, ref } from "vue";
import { ElMessage } from "element-plus";
import {
  getDailyStatus,
  getDailyCoverage,
  getDailyDates,
  getDailyList,
  pullDaily,
} from "./api";

import { useSigningConfigStore, SEGMENT_META } from "@/store/signingConfig";
import SigningParamsCard from "./components/SigningParamsCard.vue";
import BaseCurveCard from "./components/BaseCurveCard.vue";
import CostMonthlyAdjustCard from "./components/CostMonthlyAdjustCard.vue";
import CurveImportCard from "./components/CurveImportCard.vue";
import CustomBilateralCurveCard from "./components/CustomBilateralCurveCard.vue";
import CostEnergyImportCard from "./components/CostEnergyImportCard.vue";
import PageHeader from "@/components/PageHeader.vue";
import { resolveCurveYearRange } from "@/utils/yearRange";

const configStore = useSigningConfigStore();
// 曲线可选年份由参数配置决定，不再写死 2026 / 2027
const yearRange = computed(() => resolveCurveYearRange(configStore.signingParams));
const yearOptions = computed(() => yearRange.value.options);
const year = ref(2026);
const emptySegment = () => ({ sharp: [], peak: [], flat: [], valley: [] });
const cloneSegment = (value) => ({
  sharp: [...(value?.sharp || [])],
  peak: [...(value?.peak || [])],
  flat: [...(value?.flat || [])],
  valley: [...(value?.valley || [])],
});

const editing = ref(false);
const draft = ref(emptySegment());
const selectedHour = ref(null);

const poolHours = computed(() => {
  const assigned = new Set(SEGMENT_META.flatMap((meta) => draft.value[meta.key]));
  return Array.from({ length: 24 }, (_, hour) => hour).filter((hour) => !assigned.has(hour));
});

const syncDraft = () => {
  draft.value = cloneSegment(configStore.timeSegment);
};

const startEdit = () => {
  syncDraft();
  selectedHour.value = null;
  editing.value = true;
};

const cancelEdit = () => {
  editing.value = false;
  selectedHour.value = null;
  syncDraft();
};

const handlePoolClick = (hour) => {
  if (!editing.value) return;
  selectedHour.value = selectedHour.value === hour ? null : hour;
};

const handleDragStart = (hour) => {
  if (!editing.value) return;
  selectedHour.value = hour;
};

const assignTo = (key) => {
  if (!editing.value || selectedHour.value === null) return;
  const hour = selectedHour.value;
  SEGMENT_META.forEach((meta) => {
    draft.value[meta.key] = draft.value[meta.key].filter((value) => value !== hour);
  });
  draft.value[key] = [...draft.value[key], hour].sort((a, b) => a - b);
  selectedHour.value = null;
};

const handleDrop = (key) => {
  assignTo(key);
};

const removeHour = (key, hour) => {
  if (!editing.value) return;
  draft.value[key] = draft.value[key].filter((value) => value !== hour);
};

const handleSaveSegment = async () => {
  if (poolHours.value.length > 0) {
    ElMessage.warning("请先将待分配时段池中的时段分配完毕");
    return;
  }
  try {
    await configStore.save(draft.value);
    editing.value = false;
    selectedHour.value = null;
    ElMessage.success("尖峰平谷时段已保存");
  } catch (error) {
    showError(error, "保存尖峰平谷时段失败");
  }
};

const formatDate = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const createDefaultRange = (targetYear) => {
  const today = new Date();
  if (targetYear === today.getFullYear()) {
    return [
      formatDate(new Date(targetYear, today.getMonth(), 1)),
      formatDate(today),
    ];
  }
  return [`${targetYear}-01-01`, `${targetYear}-12-31`];
};

const showError = (error, fallback) => {
  if (error?.__membershipGate) return;
  ElMessage.error(error?.response?.data?.error || fallback);
};

const status = ref({ latest_date: "", total_days: 0, expected_days: 0 });
const coverage = ref([]);
const storedDates = ref([]);
const storedDateSet = computed(() => new Set(storedDates.value));
const dailyRows = ref([]);
const dailyTotal = ref(0);
const dailyLoading = ref(false);
const dailyMonth = ref(null);
const monthOptions = computed(() =>
  coverage.value.map((item) => {
    const complete = item.expected > 0 && item.stored >= item.expected;
    return {
      month: item.month,
      label: `${item.month}月 ${item.stored}/${item.expected}${complete ? " ✓" : ""}`,
      complete,
    };
  }),
);
const completeMonths = computed(() =>
  monthOptions.value.filter((item) => item.complete),
);
const pullRange = ref(createDefaultRange(year.value));
const pulling = ref(false);

const missingDays = computed(() =>
  Math.max(
    Number(status.value.expected_days || 0) -
      Number(status.value.total_days || 0),
    0,
  ),
);

const formatPrice = (value) => {
  const number = Number(value);
  return Number.isFinite(number) ? number.toFixed(1) : "—";
};

const disabledDate = (date) => {
  const text = formatDate(date);
  if (!text.startsWith(`${year.value}-`)) return true;
  return storedDateSet.value.has(text);
};

// 当前所选区间内尚未拉取的天数；为 0 时禁用拉取按钮
const missingInRange = computed(() => {
  const range = pullRange.value;
  if (!Array.isArray(range) || range.length !== 2) return 0;
  let count = 0;
  const cursor = new Date(`${range[0]}T00:00:00`);
  const end = new Date(`${range[1]}T00:00:00`);
  while (cursor <= end) {
    if (!storedDateSet.value.has(formatDate(cursor))) count += 1;
    cursor.setDate(cursor.getDate() + 1);
  }
  return count;
});

const padHour = (index) => String(index).padStart(2, "0");

const loadStatus = async () => {
  try {
    const res = await getDailyStatus(year.value);
    const data = res.data?.data || {};
    status.value = {
      latest_date: data.latest_date || "",
      total_days: Number(data.total_days || 0),
      expected_days: Number(data.expected_days || 0),
    };
  } catch (error) {
    showError(error, "加载日前电价同步状态失败");
  }
};

const loadCoverage = async () => {
  try {
    const res = await getDailyCoverage(year.value);
    const list = Array.isArray(res.data?.data) ? res.data.data : [];
    coverage.value = Array.from({ length: 12 }, (_, index) => {
      const month = index + 1;
      const item = list.find((entry) => Number(entry.month) === month) || {};
      return {
        month,
        stored: Number(item.stored || 0),
        expected: Number(item.expected || 0),
      };
    });
  } catch (error) {
    coverage.value = [];
    showError(error, "加载按月覆盖情况失败");
  }
};

const loadStoredDates = async () => {
  try {
    const res = await getDailyDates(year.value);
    storedDates.value = Array.isArray(res.data?.data) ? res.data.data : [];
  } catch (error) {
    showError(error, "加载已拉取日期失败");
  }
};

const pickDefaultMonth = () => {
  const withData = coverage.value.filter((item) => item.stored > 0);
  const source = withData.length ? withData : coverage.value;
  if (source.length) return source[source.length - 1].month;
  return new Date().getMonth() + 1;
};

const loadDailyList = async () => {
  if (!dailyMonth.value) {
    dailyRows.value = [];
    dailyTotal.value = 0;
    return;
  }
  dailyLoading.value = true;
  try {
    const res = await getDailyList(year.value, 1, 100, dailyMonth.value);
    const data = res.data?.data || {};
    dailyRows.value = Array.isArray(data.items) ? data.items : [];
    dailyTotal.value = Number(data.total || 0);
  } catch (error) {
    showError(error, "加载已拉取数据失败");
  } finally {
    dailyLoading.value = false;
  }
};

const handleMonthChange = () => {
  loadDailyList();
};

const handleYearChange = async (value) => {
  dailyMonth.value = null;
  pullRange.value = createDefaultRange(value);
  await Promise.all([loadStatus(), loadCoverage(), loadStoredDates()]);
  dailyMonth.value = pickDefaultMonth();
  loadDailyList();
};

const handlePull = async () => {
  if (!Array.isArray(pullRange.value) || pullRange.value.length !== 2) {
    ElMessage.warning("请选择拉取日期范围");
    return;
  }
  pulling.value = true;
  try {
    const res = await pullDaily(pullRange.value[0], pullRange.value[1]);
    const data = res.data?.data || {};
    const inserted = Number(data.inserted || 0);
    const skipped = Number(data.skipped || 0);
    const failed = Number(data.failed || 0);
    if (!inserted && !failed) {
      ElMessage.info("所选日期均已拉取，无需重复拉取");
    } else {
      ElMessage.success(`拉取完成：新增 ${inserted} 天 / 跳过 ${skipped} 天`);
    }
    if (failed > 0) {
      ElMessage.warning(`${failed} 天第三方无数据`);
    }
    await Promise.all([
      loadStatus(),
      loadCoverage(),
      loadStoredDates(),
      loadDailyList(),
    ]);
  } catch (error) {
    showError(error, "拉取日前电价失败");
  } finally {
    pulling.value = false;
  }
};

onMounted(async () => {
  configStore.load().then(syncDraft).catch(() => {});
  // 先读取年份配置，确定可选年份后再加载同步状态
  await configStore.loadSigningParams().catch(() => {});
  if (!yearOptions.value.includes(year.value)) {
    year.value = yearOptions.value[0];
  }
  pullRange.value = createDefaultRange(year.value);
  loadStatus();
  loadStoredDates();
  await loadCoverage();
  dailyMonth.value = pickDefaultMonth();
  loadDailyList();
});
</script>

<style scoped>
.market-config-page {
  padding: 20px 24px 48px;
  min-height: inherit;
  background:
    radial-gradient(900px 340px at 0% 0%, rgba(219, 234, 254, 0.6), rgba(219, 234, 254, 0) 70%),
    linear-gradient(180deg, #f7f9fc 0%, #edf1f7 100%);
}

.section-card {
  margin-bottom: 14px;
}

.segment-actions {
  margin-left: auto;
  display: flex;
  gap: 8px;
}

.pool-block {
  padding: 12px 14px;
  border: 1px dashed #dbe3ec;
  border-radius: 10px;
  background: #fbfcfe;
}

.pool-head {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  margin-bottom: 10px;
}

.pool-title {
  font-size: 12.5px;
  font-weight: 600;
  color: #334155;
}

.pool-hint {
  font-size: 11.5px;
  color: #8b95a5;
}

.pool-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  min-height: 24px;
  align-items: center;
}

.pool-empty {
  font-size: 12px;
  color: #0f766e;
}

.hour-tag {
  font-variant-numeric: tabular-nums;
}

.hour-tag.selectable {
  cursor: pointer;
}

.hour-tag.selectable:hover {
  border-color: #2f6fd0;
  color: #2f6fd0;
}

.hour-tag.selected {
  box-shadow: 0 0 0 2px rgba(47, 111, 208, 0.25);
}

.hour-tag.assigned {
  cursor: default;
}

.segment-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
  margin-top: 12px;
}

.segment-box {
  padding: 10px 12px;
  border: 1px solid #e8eef6;
  border-radius: 10px;
  background: #fff;
  min-height: 92px;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.segment-box.droppable {
  border-style: dashed;
  border-color: var(--seg-color);
  cursor: pointer;
}

.segment-box.droppable:hover {
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--seg-color) 18%, transparent);
}

.segment-head {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 8px;
}

.segment-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--seg-color);
}

.segment-name {
  font-size: 12.5px;
  font-weight: 600;
  color: #334155;
}

.segment-count {
  margin-left: auto;
  font-size: 11.5px;
  color: #94a3b8;
}

.segment-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}

.segment-empty {
  font-size: 12px;
  color: #b6c1cf;
}

.segment-note {
  margin: 12px 0 0;
  font-size: 11.5px;
  color: #8b95a5;
}

.segment-note span {
  margin-left: 8px;
}

@media (max-width: 1100px) {
  .segment-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

:deep(.el-card) {
  border: 1px solid #dfe7f1;
  border-radius: 12px;
  box-shadow:
    0 1px 2px rgba(15, 23, 42, 0.05),
    0 8px 24px -12px rgba(15, 23, 42, 0.18);
}

:deep(.el-card__header) {
  padding: 13px 18px;
  background: linear-gradient(180deg, #fbfcfe 0%, #f7f9fc 100%);
  border-bottom: 1px solid #edf1f6;
}

.card-head {
  display: flex;
  align-items: center;
  gap: 10px;
}

.card-title {
  font-size: 14.5px;
  font-weight: 600;
  color: #1f2937;
}

.card-desc {
  font-size: 12px;
  color: #6b7280;
}

.card-link {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-left: auto;
  font-size: 12.5px;
  font-weight: 600;
  color: #2563eb;
  text-decoration: none;
  white-space: nowrap;
}

.card-link:hover {
  color: #1d4ed8;
  text-decoration: underline;
}

.card-link .bi {
  margin-right: 0;
  font-size: 12px;
}

.sync-stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  padding: 14px 18px;
  border: 1px solid #eef2f7;
  border-radius: 10px;
  background: linear-gradient(180deg, #f8fafd 0%, #ffffff 100%);
}

.stat-label {
  display: block;
  font-size: 11.5px;
  color: #6b7280;
  margin-bottom: 4px;
}

.stat-value {
  font-size: 19px;
  font-weight: 700;
  letter-spacing: -0.2px;
  color: #0f172a;
}

.stat-value small {
  font-size: 11.5px;
  font-weight: 500;
  color: #8b95a5;
  margin-left: 2px;
}

.stat-value.is-warn {
  color: #b45309;
}

.sync-toolbar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 14px;
}

.toolbar-note {
  font-size: 11px;
  color: #8b95a5;
}

.daily-list-block {
  margin-top: 18px;
  padding-top: 16px;
  border-top: 1px dashed #e2e8f0;
}

.daily-list-head {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 10px;
  flex-wrap: wrap;
}

.complete-months {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 10px;
}

.complete-label {
  font-size: 12px;
  color: #64748b;
}

.complete-empty {
  font-size: 12px;
  color: #9aa5b5;
}

.daily-table {
  width: 100%;
}

.daily-table :deep(.el-table__body td),
.daily-table :deep(.el-table__header th) {
  padding: 4px 0;
  font-size: 12px;
}

.coverage-title {
  flex: none;
  font-size: 12.5px;
  font-weight: 600;
  color: #334155;
  line-height: 24px;
}

.coverage-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.extrap-hint {
  margin-left: 4px;
  font-size: 10.5px;
  color: #b45309;
}

:deep(.el-table th.el-table__cell) {
  font-size: 12.5px;
  font-weight: 600;
}

:deep(.el-table .cell) {
  line-height: 1.5;
}

.bi {
  margin-right: 4px;
}
</style>

<style>
/* 参数配置页：统一增强各配置卡片的标题与头部视觉 */
.market-config-page > .el-card.section-card .el-card__header {
  background: linear-gradient(90deg, #e8f1ff 0%, #f5f9ff 55%, #ffffff 100%);
  border-bottom: 1px solid #dbe8fa;
}

.market-config-page > .el-card.section-card {
  border-top: 2px solid var(--card-accent, #2563eb);
}

.market-config-page > .el-card.section-card:nth-of-type(4n + 1) {
  --card-accent: #2563eb;
  --card-accent-2: #06b6d4;
}

.market-config-page > .el-card.section-card:nth-of-type(4n + 2) {
  --card-accent: #7c3aed;
  --card-accent-2: #a855f7;
}

.market-config-page > .el-card.section-card:nth-of-type(4n + 3) {
  --card-accent: #0d9488;
  --card-accent-2: #22c55e;
}

.market-config-page > .el-card.section-card:nth-of-type(4n) {
  --card-accent: #ea580c;
  --card-accent-2: #f59e0b;
}

.market-config-page .el-card .card-title {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 15px;
  font-weight: 700;
  letter-spacing: 0.2px;
  color: #1e3a8a;
}

.market-config-page .el-card .card-title::before {
  content: "";
  width: 4px;
  height: 16px;
  border-radius: 3px;
  background: linear-gradient(
    180deg,
    var(--card-accent, #2563eb),
    var(--card-accent-2, #06b6d4)
  );
  box-shadow: 0 0 0 3px
    color-mix(in srgb, var(--card-accent, #2563eb) 14%, transparent);
}

.market-config-page .el-card .card-desc {
  color: #64748b;
}

/* 标题旁的标签统一做胶囊化处理，并使用当前卡片强调色 */
.market-config-page .el-card .card-head .el-tag {
  display: inline-flex;
  align-items: center;
  height: 22px;
  padding: 0 10px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 600;
  letter-spacing: 0.2px;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
}

.market-config-page .el-card .card-head .scope-tag {
  border: 1px solid transparent;
}

.market-config-page .el-card .card-head .scope-tag::before {
  content: "";
  width: 5px;
  height: 5px;
  margin-right: 5px;
  border-radius: 50%;
  background: currentColor;
  opacity: 0.75;
}

.market-config-page .el-card .card-head .scope-tag.scope-global {
  color: #1d4ed8;
  background: #eff6ff;
  border-color: #bfdbfe;
}

.market-config-page .el-card .card-head .scope-tag.scope-company {
  color: #0f766e;
  background: #f0fdfa;
  border-color: #a7f3d0;
}

.market-config-page .el-card .card-head .status-text {
  font-size: 12px;
  color: #64748b;
  white-space: nowrap;
}

.market-config-page .el-card .card-head .el-tag.el-tag--success {
  color: #0f766e;
  background: #f0fdfa;
  border-color: #a7f3d0;
}

.market-config-page .el-card .card-head .el-tag.el-tag--warning {
  color: #b45309;
  background: #fffbeb;
  border-color: #fde68a;
}
</style>
