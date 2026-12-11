<template>
  <div class="official-spread-page" v-loading="loading">
    <div class="page-head">
      <span class="title-mark"><i class="bi bi-table" /></span>
      <div class="head-text">
        <h1 class="page-title">价差官方统调版查询</h1>
        <p class="page-sub">
          official_price_data 表 {{ startDate }} 起的全部记录，缺失判定截至
          {{ missingEndDate || "—" }}
        </p>
      </div>
      <div class="head-actions">
        <el-button :disabled="backfilling" @click="loadOverview">刷新</el-button>
        <el-button
          type="primary"
          :loading="backfilling"
          :disabled="missingDates.length === 0"
          @click="handleBackfillAll"
        >
          {{ backfillButtonText }}
        </el-button>
      </div>
    </div>

    <div class="stat-row">
      <el-card shadow="never" class="stat-card">
        <div class="stat-label">已拉取天数</div>
        <div class="stat-value">{{ presentCount }}</div>
      </el-card>
      <el-card shadow="never" class="stat-card">
        <div class="stat-label">缺失天数</div>
        <div class="stat-value danger">{{ missingDates.length }}</div>
      </el-card>
      <el-card shadow="never" class="stat-card">
        <div class="stat-label">统计总天数</div>
        <div class="stat-value">{{ presentCount + missingDates.length }}</div>
      </el-card>
    </div>

    <el-card shadow="never">
      <el-table
        :data="tableRows"
        border
        stripe
        row-key="data_date"
        max-height="640"
        :row-expandable="isRowExpandable"
        @expand-change="handleExpandChange"
      >
        <el-table-column type="expand">
          <template #default="{ row }">
            <div v-if="row.missing" class="expand-empty">
              缺失日期，暂无时段数据
            </div>
            <div v-else v-loading="row.detailLoading" class="expand-body">
              <el-table
                v-if="row.periods"
                :data="row.periodRows"
                size="small"
                border
              >
                <el-table-column prop="period" label="时段" width="100" />
                <el-table-column label="低价方向" width="100">
                  <template #default="{ row: period }">
                    <span
                      v-if="period.spread_direction === true"
                      class="spread-low"
                      >日前</span
                    >
                    <span
                      v-else-if="period.spread_direction === false"
                      class="spread-high"
                      >实时</span
                    >
                    <span v-else class="no-data">—</span>
                  </template>
                </el-table-column>
                <el-table-column label="日前低概率" width="120">
                  <template #default="{ row: period }">
                    {{ formatPct(period.low_probability) }}
                  </template>
                </el-table-column>
              </el-table>
              <div v-else-if="!row.detailLoading" class="expand-empty">
                细节加载失败，收起后重试
              </div>
            </div>
          </template>
        </el-table-column>

        <el-table-column prop="data_date" label="日期" width="120" />
        <el-table-column prop="weekday" label="星期" width="90" />
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="row.missing ? 'danger' : 'success'" size="small">
              {{ row.missing ? "缺失" : "已拉取" }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="period_count" label="时段数" width="90">
          <template #default="{ row }">
            {{ row.missing ? "—" : row.period_count }}
          </template>
        </el-table-column>
        <el-table-column prop="updated_at" label="更新时间" min-width="170">
          <template #default="{ row }">
            {{ row.missing ? "—" : row.updated_at || "—" }}
          </template>
        </el-table-column>
      </el-table>
    </el-card>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { ElMessage } from "element-plus";
import {
  backfillOfficialApi,
  getOfficialOverviewApi,
  getOfficialPeriodsApi,
} from "./api";

const WEEKDAYS = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];

const loading = ref(false);
const backfilling = ref(false);
const startDate = ref("2026-10-08");
const missingEndDate = ref("");
const records = ref([]);
const missingDates = ref([]);
const details = ref({});
const progress = ref({ current: 0, total: 0, date: "" });

let disposed = false;

const presentCount = computed(
  () =>
    records.value.filter((item) => item.data_date <= missingEndDate.value)
      .length,
);

const backfillButtonText = computed(() => {
  if (!backfilling.value) {
    return `一键补齐缺失（${missingDates.value.length} 天）`;
  }
  if (!progress.value.date) return "正在补齐...";
  return `正在补齐 ${progress.value.current}/${progress.value.total}：${progress.value.date}`;
});

const tableRows = computed(() => {
  const presentRows = records.value.map((item) => {
    const detail = details.value[item.data_date] || {};
    const periods = detail.periods || null;
    return {
      data_date: item.data_date,
      weekday: getWeekday(item.data_date),
      missing: false,
      period_count: item.period_count,
      updated_at: item.updated_at,
      periods,
      periodRows: buildPeriodRows(periods),
      detailLoading: Boolean(detail.loading),
    };
  });

  const missingRows = missingDates.value.map((date) => ({
    data_date: date,
    weekday: getWeekday(date),
    missing: true,
    period_count: 0,
    updated_at: null,
    periods: null,
    periodRows: [],
    detailLoading: false,
  }));

  return [...presentRows, ...missingRows].sort((a, b) => {
    if (a.data_date === b.data_date) return 0;
    return a.data_date < b.data_date ? 1 : -1;
  });
});

function getWeekday(dateStr) {
  const date = new Date(`${dateStr}T00:00:00`);
  return WEEKDAYS[date.getDay()] || "";
}

function buildPeriodRows(periods) {
  if (!periods) return [];
  return Object.keys(periods)
    .sort()
    .map((period) => ({ period, ...periods[period] }));
}

function formatPct(value) {
  if (value === null || value === undefined) return "—";
  const num = Number(value);
  if (!Number.isFinite(num)) return "—";
  return Math.round(num * 100) + "%";
}

async function loadOverview() {
  loading.value = true;
  try {
    const res = await getOfficialOverviewApi();
    const body = res.data;
    if (!body || !body.success) {
      throw new Error(body?.error || "加载失败");
    }
    startDate.value = body.data.start_date;
    missingEndDate.value = body.data.missing_end_date;
    records.value = body.data.records || [];
    missingDates.value = body.data.missing_dates || [];

    const recordDates = new Set(records.value.map((item) => item.data_date));
    const keptDetails = {};
    Object.entries(details.value).forEach(([date, detail]) => {
      if (recordDates.has(date)) keptDetails[date] = detail;
    });
    details.value = keptDetails;
  } catch (error) {
    if (disposed) return;
    ElMessage.error(
      error.response?.status === 403
        ? "仅内部用户可访问"
        : error.message || "加载价差官方统调版记录失败",
    );
  } finally {
    loading.value = false;
  }
}

async function loadDetail(date) {
  details.value = { ...details.value, [date]: { loading: true, periods: null } };
  try {
    const res = await getOfficialPeriodsApi(date);
    const body = res.data;
    if (!body || !body.success) {
      throw new Error(body?.error || "加载失败");
    }
    details.value = {
      ...details.value,
      [date]: { loading: false, periods: body.data.periods || {} },
    };
  } catch (error) {
    details.value = {
      ...details.value,
      [date]: { loading: false, periods: null },
    };
    if (disposed) return;
    ElMessage.error(
      error.response?.status === 403
        ? "仅内部用户可访问"
        : error.response?.data?.error || `加载 ${date} 时段详情失败`,
    );
  }
}

function isRowExpandable(row) {
  return !row.missing;
}

function handleExpandChange(row, expandedRows) {
  if (!expandedRows.includes(row) || row.missing) return;
  const cached = details.value[row.data_date];
  if (cached && (cached.loading || cached.periods)) return;
  loadDetail(row.data_date);
}

function summarizeDates(dates) {
  if (dates.length <= 10) return dates.join("、");
  return `${dates.slice(0, 10).join("、")} 等 ${dates.length} 天`;
}

function notifyResult(succeeded, failed) {
  if (succeeded.length && failed.length === 0) {
    ElMessage.success(`已成功补齐：${summarizeDates(succeeded)}`);
  } else if (succeeded.length > 0) {
    ElMessage.warning(
      `已成功补齐：${summarizeDates(succeeded)}；失败：${summarizeDates(
        failed,
      )}，可再次点击补齐重试`,
    );
  } else {
    ElMessage.error(`补齐失败：${summarizeDates(failed)}`);
  }
}

async function handleBackfillAll() {
  const dates = [...missingDates.value].sort();
  if (dates.length === 0 || backfilling.value) return;

  backfilling.value = true;
  const succeeded = [];
  const failed = [];

  try {
    for (let index = 0; index < dates.length; index += 1) {
      if (disposed) break;
      const date = dates[index];
      progress.value = {
        current: index + 1,
        total: dates.length,
        date,
      };
      try {
        const res = await backfillOfficialApi(date);
        if (res.data && res.data.success) {
          succeeded.push(date);
        } else {
          failed.push(date);
        }
      } catch (error) {
        failed.push(date);
        console.error(
          `补齐 ${date} 失败:`,
          error.response?.data || error.message,
        );
      }
    }
  } finally {
    backfilling.value = false;
    progress.value = { current: 0, total: 0, date: "" };
  }

  if (!disposed) {
    notifyResult(succeeded, failed);
    await loadOverview();
  }
}

onMounted(loadOverview);

onBeforeUnmount(() => {
  disposed = true;
});
</script>

<style scoped>
.official-spread-page {
  padding: 20px 24px 32px;
}

.page-head {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 18px;
}

.title-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: 10px;
  background: #e8f1ff;
  color: #2f6fed;
  font-size: 18px;
}

.head-text {
  flex: 1;
}

.page-title {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  color: #1f2d3d;
}

.page-sub {
  margin: 4px 0 0;
  font-size: 13px;
  color: #7a8699;
}

.head-actions {
  display: flex;
  gap: 8px;
}

.stat-row {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
  margin-bottom: 16px;
}

.stat-card {
  border: 1px solid #e8ecf3;
}

.stat-label {
  font-size: 13px;
  color: #7a8699;
}

.stat-value {
  margin-top: 6px;
  font-size: 24px;
  font-weight: 600;
  color: #1f2d3d;
}

.stat-value.danger {
  color: #e05252;
}

.expand-body {
  padding: 8px 16px 12px;
  min-height: 48px;
}

.expand-empty {
  padding: 12px 16px;
  color: #98a3b3;
  font-size: 13px;
}

.spread-low {
  color: #2f8f4e;
  font-weight: 600;
}

.spread-high {
  color: #d97706;
  font-weight: 600;
}

.no-data {
  color: #98a3b3;
}
</style>
