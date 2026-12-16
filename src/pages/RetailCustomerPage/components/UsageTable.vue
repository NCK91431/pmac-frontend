<template>
  <div class="usage-table">
    <div class="usage-toolbar">
      <div class="toolbar-left">
        <span class="toolbar-label">年份</span>
        <el-select
          v-model="viewYear"
          style="width: 120px"
          :disabled="!viewYears.length"
          @change="handleYearChange"
        >
          <el-option
            v-for="year in viewYears"
            :key="year"
            :label="`${year} 年`"
            :value="year"
          />
        </el-select>
        <span class="toolbar-hint">
          已上传 {{ viewSummary.uploaded_days || 0 }} 天 ·
          {{ formatTotal(viewSummary.uploaded_mwh) }} 兆瓦时
          <template v-if="viewSummary.extrapolated_days">
            · 外推 {{ viewSummary.extrapolated_days }} 天
          </template>
        </span>
      </div>
      <div class="toolbar-right">
        <span class="chip">
          <i class="bi bi-clock" />
          区间 <b>{{ dateRangeText }}</b>
        </span>
        <span class="chip">
          <i class="bi bi-check-circle" />
          完整性 <b>{{ integrityText }}</b>
        </span>
      </div>
    </div>

    <div v-if="monthStatus.length" class="month-buttons">
      <button
        v-for="item in monthStatus"
        :key="item.month"
        type="button"
        class="month-btn"
        :class="{ active: viewMonth === item.month }"
        :disabled="!item.available"
        @click="handleMonthChange(item.month)"
      >
        {{ item.month }} 月
        <span v-if="item.extrapolated" class="month-tag">外推</span>
      </button>
    </div>

    <div v-if="viewWarning" class="usage-warning">{{ viewWarning }}</div>

    <div v-if="selectedDates.length" class="bulkbar">
      <i class="bi bi-check-circle" />
      <span>已选择 <b>{{ selectedDates.length }}</b> 天数据</span>
      <button class="btn-ghost-danger" @click="handleDeleteSelected">
        <i class="bi bi-trash" />删除选中日期
      </button>
    </div>

    <div v-if="monthRows.length" class="month-summary">
      本月：真实 {{ monthRealRows.length }} 天 / 外推
      {{ monthExtrapolatedDays }} 天，合计 {{ formatTotal(monthTotalMwh) }} 兆瓦时
    </div>

    <div class="table-wrap" v-loading="loading">
      <table class="hours-grid" :class="{ 'detail-open': detailOpen }">
        <thead>
          <tr>
            <th rowspan="2" class="col-check">
              <input
                type="checkbox"
                class="cb"
                :checked="allSelected"
                :disabled="!monthRealRows.length"
                @change="toggleAll"
              />
            </th>
            <th rowspan="2">用电日期</th>
            <th rowspan="2">类型</th>
            <th rowspan="2">数据来源</th>
            <th rowspan="2">小时完整性</th>
            <th
              :colspan="detailOpen ? 24 : 1"
              class="detail-head"
              @click="detailOpen = !detailOpen"
            >
              <span>{{ detailOpen ? "明细（0-23点）" : "明细" }}</span>
              <i
                class="bi bi-chevron-right detail-arrow"
                :class="{ rotated: detailOpen }"
              />
            </th>
            <th rowspan="2">日合计（兆瓦时）</th>
            <th v-if="showImportTime" rowspan="2">导入时间</th>
            <th rowspan="2" class="align-right">操作</th>
          </tr>
          <tr v-if="detailOpen">
            <th v-for="hour in 24" :key="hour" class="detail-col">
              {{ hour - 1 }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="row in monthRows"
            :key="row.usage_date"
            :class="{
              selected: selectedDates.includes(row.usage_date),
              extrapolated: row.is_extrapolated,
            }"
          >
            <td>
              <input
                type="checkbox"
                class="cb"
                :checked="selectedDates.includes(row.usage_date)"
                :disabled="row.is_extrapolated"
                @change="toggleRow(row.usage_date)"
              />
            </td>
            <td class="mono strong">{{ row.usage_date }}</td>
            <td>
              <span v-if="row.is_extrapolated" class="tag tag-warn">外推</span>
              <span v-else class="tag tag-blue">真实</span>
            </td>
            <td>
              <template v-if="row.is_extrapolated">
                <span>外推</span>
                <div class="source-dates">
                  {{ (row.source_dates || []).map((d) => d.slice(5)).join(" / ") }}
                </div>
              </template>
              <span v-else class="tag tag-blue">
                {{ DATA_SOURCE_LABELS[row.data_source] || "—" }}
              </span>
            </td>
            <td
              class="mono"
              :class="{ incomplete: Number(row.hour_complete) < 24 }"
            >
              {{ row.hour_complete }} / 24
            </td>
            <template v-if="detailOpen">
              <td
                v-for="hour in 24"
                :key="hour"
                class="detail-col mono"
              >
                {{ formatHour(row.hours[hour - 1]) }}
              </td>
            </template>
            <td v-else class="detail-placeholder"></td>
            <td class="mono">{{ formatTotal(row.day_total_mwh) }}</td>
            <td v-if="showImportTime" class="mono muted">
              {{ row.created_at }}
            </td>
            <td class="align-right">
              <button
                v-if="!row.is_extrapolated"
                class="link-danger"
                @click="handleDeleteRow(row)"
              >
                删除
              </button>
              <span v-else class="muted">—</span>
            </td>
          </tr>
          <tr v-if="!loading && !monthRows.length">
            <td :colspan="emptyColspan" class="empty-row">暂无历史用电数据</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, ref, watch } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import { getUsageView, deleteUsage, DATA_SOURCE_LABELS } from "../api";

const props = defineProps({
  customerId: { type: [String, Number], required: true },
  showImportTime: { type: Boolean, default: true },
  refreshKey: { type: Number, default: 0 },
});

const loading = ref(false);
const viewYears = ref([]);
const viewYear = ref(null);
const viewMonth = ref(null);
const monthStatus = ref([]);
const viewItems = ref([]);
const viewSummary = ref({
  uploaded_days: 0,
  uploaded_mwh: 0,
  extrapolated_days: 0,
  extrapolated_mwh: 0,
});
const viewWarning = ref("");
const detailOpen = ref(false);
const selectedDates = ref([]);

const monthRows = computed(() =>
  viewItems.value.filter(
    (row) => Number(row.usage_date.slice(5, 7)) === Number(viewMonth.value),
  ),
);

const monthRealRows = computed(() =>
  monthRows.value.filter((row) => !row.is_extrapolated),
);

const monthExtrapolatedDays = computed(
  () => monthRows.value.length - monthRealRows.value.length,
);

const monthTotalMwh = computed(() =>
  monthRows.value.reduce(
    (sum, row) => sum + Number(row.day_total_mwh || 0),
    0,
  ),
);

const realRows = computed(() =>
  viewItems.value.filter((row) => !row.is_extrapolated),
);

const allSelected = computed(
  () =>
    monthRealRows.value.length > 0 &&
    monthRealRows.value.every((row) =>
      selectedDates.value.includes(row.usage_date),
    ),
);

const dateRangeText = computed(() => {
  const rows = realRows.value;
  if (!rows.length) return "—";
  return `${rows[0].usage_date} ~ ${rows[rows.length - 1].usage_date}`;
});

const integrityText = computed(() => {
  if (!realRows.value.length) return "—";
  const incomplete = realRows.value.find(
    (row) => Number(row.hour_complete) < 24,
  );
  return incomplete ? `${incomplete.hour_complete} / 24` : "24 / 24";
});

const emptyColspan = computed(
  () => 7 + (detailOpen.value ? 24 : 1) + (props.showImportTime ? 1 : 0),
);

const formatHour = (value) => {
  if (value === null || value === undefined) return "—";
  const number = Number(value);
  if (!Number.isFinite(number)) return "—";
  return String(Number(number.toFixed(6)));
};

const formatTotal = (value) => {
  const number = Number(value);
  return Number.isFinite(number) ? number.toFixed(2) : "0.00";
};

const loadView = async (year) => {
  if (!props.customerId) return;
  loading.value = true;
  try {
    const res = await getUsageView(props.customerId, year ? { year } : {});
    const data = res.data?.data || {};
    viewYears.value = data.years || [];
    viewYear.value = data.year || null;
    monthStatus.value = data.months || [];
    viewItems.value = data.items || [];
    viewSummary.value = data.summary || {
      uploaded_days: 0,
      uploaded_mwh: 0,
      extrapolated_days: 0,
      extrapolated_mwh: 0,
    };
    viewWarning.value = data.warning || "";
    selectedDates.value = [];
    const currentAvailable = monthStatus.value.find(
      (item) => item.month === viewMonth.value && item.available,
    );
    if (!currentAvailable) {
      viewMonth.value =
        data.default_month ||
        monthStatus.value.find((item) => item.available)?.month ||
        null;
    }
  } catch (error) {
    ElMessage.error(error.response?.data?.error || "加载历史用电数据失败");
  } finally {
    loading.value = false;
  }
};

const handleYearChange = (year) => {
  viewMonth.value = null;
  selectedDates.value = [];
  loadView(year);
};

const handleMonthChange = (month) => {
  viewMonth.value = month;
  selectedDates.value = [];
};

const toggleAll = () => {
  selectedDates.value = allSelected.value
    ? []
    : monthRealRows.value.map((row) => row.usage_date);
};

const toggleRow = (date) => {
  if (selectedDates.value.includes(date)) {
    selectedDates.value = selectedDates.value.filter((item) => item !== date);
  } else {
    selectedDates.value = [...selectedDates.value, date];
  }
};

const doDelete = async (dates) => {
  try {
    const res = await deleteUsage(props.customerId, dates);
    const data = res.data?.data || {};
    ElMessage.success(
      `已删除 ${data.deleted_days ?? dates.length} 天数据（${
        data.deleted_rows ?? 0
      } 条小时记录）`,
    );
    await loadView(viewYear.value);
  } catch (error) {
    ElMessage.error(error.response?.data?.error || "删除失败");
  }
};

const handleDeleteSelected = async () => {
  try {
    await ElMessageBox.confirm(
      `确认删除选中的 ${selectedDates.value.length} 天数据？删除后需重新上传。`,
      "删除用电数据",
      { type: "warning", confirmButtonText: "删除", cancelButtonText: "取消" },
    );
  } catch (error) {
    return;
  }
  await doDelete([...selectedDates.value]);
};

const handleDeleteRow = async (row) => {
  try {
    await ElMessageBox.confirm(
      `确认删除 ${row.usage_date} 的用电数据？删除后需重新上传。`,
      "删除用电数据",
      { type: "warning", confirmButtonText: "删除", cancelButtonText: "取消" },
    );
  } catch (error) {
    return;
  }
  await doDelete([row.usage_date]);
};

watch(
  () => props.customerId,
  () => {
    viewYear.value = null;
    viewMonth.value = null;
    selectedDates.value = [];
    loadView(null);
  },
);

watch(
  () => props.refreshKey,
  () => loadView(viewYear.value),
);

onMounted(() => loadView(null));
</script>

<style scoped>
.usage-table {
  font-size: 13px;
}

.usage-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 10px;
}

.toolbar-left {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.toolbar-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.toolbar-label {
  font-size: 12.5px;
  color: #5c6678;
}

.toolbar-hint {
  font-size: 12.5px;
  color: #6b7280;
  font-variant-numeric: tabular-nums;
}

.chip {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 5px 11px;
  background: #f8fafc;
  border: 1px solid #e7edf5;
  border-radius: 6px;
  font-size: 12.5px;
  color: #4b5563;
}

.chip b {
  color: #1f2937;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.chip .bi {
  color: #64748b;
}

.month-buttons {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 12px;
}

.month-btn {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 30px;
  padding: 0 12px;
  border: 1px solid #dbe4ef;
  border-radius: 6px;
  background: #fff;
  color: #4b5563;
  font-size: 12.5px;
  cursor: pointer;
}

.month-btn:hover:not(:disabled) {
  border-color: #92b9e4;
  color: #1e4f8a;
}

.month-btn.active {
  border-color: #2c6fbb;
  background: #eaf2fb;
  color: #1e4f8a;
  font-weight: 600;
}

.month-btn:disabled {
  cursor: not-allowed;
  color: #b8c2cf;
  background: #f7f9fc;
}

.month-tag {
  padding: 0 5px;
  border-radius: 999px;
  background: #fff7e6;
  border: 1px solid #fbbf24;
  color: #b45309;
  font-size: 10.5px;
  line-height: 15px;
}

.month-summary {
  font-size: 12.5px;
  color: #475569;
  margin-bottom: 8px;
  font-variant-numeric: tabular-nums;
}

.usage-warning {
  padding: 7px 12px;
  margin-bottom: 10px;
  border-radius: 6px;
  background: #fff7e6;
  border: 1px solid #fde68a;
  color: #b45309;
  font-size: 12.5px;
}

.bulkbar {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 12px;
  background: #eaf2fb;
  border: 1px solid #cfe0f5;
  border-radius: 6px;
  color: #1e4f8a;
  font-size: 12.5px;
  margin-bottom: 10px;
}

.bulkbar b {
  font-variant-numeric: tabular-nums;
}

.btn-ghost-danger {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 28px;
  padding: 0 10px;
  border-radius: 5px;
  border: 1px solid #fecaca;
  background: #fff;
  color: #dc2626;
  font-size: 12px;
  cursor: pointer;
}

.btn-ghost-danger:hover {
  background: #fef2f2;
  border-color: #fca5a5;
}

.table-wrap {
  overflow-x: auto;
  min-height: 120px;
}

.hours-grid {
  width: 100%;
  border-collapse: collapse;
  table-layout: auto;
  font-size: 12.5px;
}

.hours-grid th {
  text-align: left;
  font-weight: 600;
  color: #64748b;
  background: #f7f9fc;
  padding: 9px 10px;
  border-bottom: 1px solid #e9eef5;
  white-space: nowrap;
  font-size: 12px;
}

.hours-grid td {
  padding: 10px;
  border-bottom: 1px solid #f1f4f8;
  color: #4b5563;
  white-space: nowrap;
}

.hours-grid tbody tr:hover td {
  background: #fafcff;
}

.hours-grid tbody tr.selected td {
  background: #f2f7fd;
}

.hours-grid tbody tr.extrapolated td {
  background: #fffdf5;
}

.hours-grid .strong {
  color: #1f2937;
  font-weight: 500;
}

.mono {
  font-variant-numeric: tabular-nums;
}

.muted {
  color: #94a3b8;
}

.align-right {
  text-align: right;
}

.incomplete {
  color: #b45309;
}

.col-check {
  width: 36px;
}

.cb {
  width: 14px;
  height: 14px;
  accent-color: #2c6fbb;
  cursor: pointer;
}

.cb:disabled {
  cursor: not-allowed;
}

.detail-head {
  cursor: pointer;
  user-select: none;
  color: #2c6fbb;
  text-align: center;
}

.detail-arrow {
  font-size: 12px;
  margin-left: 4px;
  transition: transform 0.15s;
  display: inline-block;
}

.detail-arrow.rotated {
  transform: rotate(90deg);
}

.detail-col {
  text-align: center;
  font-variant-numeric: tabular-nums;
  min-width: 46px;
  padding: 8px 6px;
  font-size: 11.5px;
}

.hours-grid.detail-open td.detail-col {
  background: #fbfdff;
}

.detail-placeholder {
  width: 48px;
}

.tag {
  display: inline-flex;
  align-items: center;
  font-size: 11.5px;
  padding: 1px 8px;
  border-radius: 999px;
  white-space: nowrap;
}

.tag-blue {
  color: #1d4ed8;
  background: #eff6ff;
  border: 1px solid #bfdbfe;
}

.tag-warn {
  color: #b45309;
  background: #fff7e6;
  border: 1px solid #fbbf24;
}

.source-dates {
  margin-top: 2px;
  font-size: 11px;
  color: #9a6a1a;
  font-variant-numeric: tabular-nums;
}

.link-danger {
  border: none;
  background: none;
  color: #dc2626;
  padding: 0 6px;
  height: 26px;
  cursor: pointer;
  border-radius: 4px;
  font-size: 12.5px;
}

.link-danger:hover {
  background: #fef2f2;
  color: #b91c1c;
}

.empty-row {
  text-align: center;
  color: #94a3b8;
  padding: 28px 0 !important;
}
</style>
