<template>
  <div class="spot-price-page" v-loading="overviewLoading">
    <div class="page-head">
      <span class="title-mark"><i class="bi bi-lightning-charge" /></span>
      <div class="head-text">
        <h1 class="page-title">日前电价</h1>
        <p class="page-sub">
          {{ yearValue || "—" }} 年日前市场分时价格 · 按月查看 24 点均价，或查询逐日价格
        </p>
      </div>
    </div>

    <el-card shadow="never" class="section-card">
      <el-tabs v-model="activeTab" class="spot-tabs">
        <!-- 按月查看 -->
        <el-tab-pane label="按月查看" name="month">
          <div class="toolbar">
            <span class="field-label">数据年份</span>
            <el-select
              v-model="yearValue"
              style="width: 120px"
              :disabled="availableYears.length <= 1"
            >
              <el-option
                v-for="year in availableYears"
                :key="year"
                :label="`${year} 年`"
                :value="year"
              />
            </el-select>
            <span class="field-label">选择月份</span>
            <el-select
              v-model="monthValue"
              style="width: 150px"
              placeholder="选择月份"
            >
              <el-option
                v-for="option in monthOptions"
                :key="option.value"
                :label="option.ext ? `${option.label}（外推）` : option.label"
                :value="option.value"
              />
            </el-select>
            <el-tag
              v-if="currentMonthOption?.ext"
              type="warning"
              effect="light"
              size="small"
            >
              外推
            </el-tag>
            <span v-if="currentMonthOption" class="toolbar-note">
              <template v-if="currentMonthOption.ext">
                按 10 月分时形态 × 10→11 月涨幅推算 · 共
                {{ currentMonthOption.days }} 天
              </template>
              <template v-else-if="currentMonthOption.incomplete">
                分时价格为当月各时点日前算术均价 · 当月仅有
                <b>{{ currentMonthOption.days }}</b> /
                {{ currentMonthOption.expectedDays }} 天数据
              </template>
              <template v-else>
                分时价格为当月各时点日前算术均价 · 共
                {{ currentMonthOption.days }} 天
              </template>
            </span>
          </div>

          <el-empty v-if="!currentMonth" description="暂无日前电价数据" />

          <template v-else>
            <div class="kpis">
              <div class="kpi main">
                <div class="kpi-label">月均价</div>
                <div class="kpi-value">
                  {{ formatYuanKwh(toYuanKwh(monthSummary.avg))
                  }}<small>元/kWh</small>
                </div>
              </div>
              <div class="kpi peak">
                <div class="kpi-label">最高时点</div>
                <div class="kpi-value">
                  {{ formatYuanKwh(toYuanKwh(monthSummary.max)) }}
                  <small>元/kWh @{{ monthSummary.maxHour }} 时</small>
                </div>
              </div>
              <div class="kpi valley">
                <div class="kpi-label">最低时点</div>
                <div class="kpi-value">
                  {{ formatYuanKwh(toYuanKwh(monthSummary.min)) }}
                  <small>元/kWh @{{ monthSummary.minHour }} 时</small>
                </div>
              </div>
              <div class="kpi">
                <div class="kpi-label">峰谷价差</div>
                <div class="kpi-value">
                  {{ formatLi(monthSummary.spread, 1) }}<small>分/kWh</small>
                </div>
              </div>
            </div>

            <SpotPriceChart :points="monthHourRows" :height="320" />

            <div class="legend">
              <span
                v-for="item in legendItems"
                :key="item.key"
                class="legend-item"
              >
                <i :style="{ background: item.color }" />{{ item.label }}
                <em>{{ item.hours }}</em>
              </span>
              <span class="legend-note">时段划分取自「参数配置」</span>
            </div>

            <h2 class="sec-title"><span class="bar" />24 小时分时价格明细</h2>
            <div class="tbl-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>时刻</th>
                    <th>时段</th>
                    <th>展示价（元/kWh）</th>
                    <th>原始价（厘/kWh）</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="row in monthHourRows" :key="row.hour">
                    <td>{{ row.timeLabel }}</td>
                    <td>
                      <span
                        class="seg"
                        :style="{ color: row.segColor, background: row.segBg }"
                      >
                        {{ row.segLabel }}
                      </span>
                    </td>
                    <td>{{ formatYuanKwh(row.yuan) }}</td>
                    <td class="muted">{{ formatLi(row.raw) }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p class="note">
              数据来源：广东电力市场公开数据。峰谷价差 =（24 点最高价 −
              最低价）× 100，单位为分/kWh；时段标记取自「参数配置」。 展示价 =
              原始价 ÷ 1000；1 元/MWh = 1 厘/kWh。
              <template v-if="currentMonthOption?.ext">
                当前月份为外推数据：按 10 月分时形态与 10→11 月 comp
                涨幅推算，非实际成交价。
              </template>
            </p>
          </template>
        </el-tab-pane>

        <!-- 逐日明细 -->
        <el-tab-pane label="逐日明细" name="day">
          <div class="toolbar">
            <span class="field-label">数据年份</span>
            <el-select
              v-model="yearValue"
              style="width: 120px"
              :disabled="availableYears.length <= 1"
            >
              <el-option
                v-for="year in availableYears"
                :key="year"
                :label="`${year} 年`"
                :value="year"
              />
            </el-select>
            <span class="field-label">月份</span>
            <el-select
              v-model="dayMonth"
              style="width: 150px"
              placeholder="选择月份"
            >
              <el-option
                v-for="option in monthOptions"
                :key="option.value"
                :label="option.ext ? `${option.label}（外推）` : option.label"
                :value="option.value"
              />
            </el-select>
            <el-input
              v-model="dayKeyword"
              class="search-input"
              :placeholder="`搜索日期，如 ${yearValue || 'YYYY'}-01-15`"
              clearable
              :prefix-icon="Search"
            />
            <span class="toolbar-note">共 {{ filteredRows.length }} 天</span>
          </div>

          <div v-if="currentDayOption?.ext" class="ext-banner">
            <i class="bi bi-exclamation-triangle" />
            <span>
              {{ dayMonth }} 月为外推数据：按 10 月同日形态与 10→11
              月涨幅推算，非实际成交价。
            </span>
          </div>

          <div v-loading="dailyLoading" class="day-body">
            <el-empty
              v-if="!filteredRows.length"
              description="没有匹配的日期"
            />

            <template v-else>
              <el-table
                :data="pagination.items"
                class="day-table"
                row-key="date"
                @row-click="handleOpenDay"
              >
                <el-table-column label="日期" min-width="150">
                  <template #default="{ row }">
                    <span>{{ row.date }}</span>
                    <el-tag
                      v-if="row.ext"
                      class="ext-tag"
                      type="warning"
                      effect="plain"
                      size="small"
                    >
                      外推
                    </el-tag>
                  </template>
                </el-table-column>
                <el-table-column
                  label="日均价（元/kWh）"
                  min-width="140"
                  align="right"
                >
                  <template #default="{ row }">
                    {{ formatYuanKwh(toYuanKwh(row.summary.avg)) }}
                  </template>
                </el-table-column>
                <el-table-column
                  label="最高（元/kWh）"
                  min-width="130"
                  align="right"
                >
                  <template #default="{ row }">
                    <span class="val-peak">
                      {{ formatYuanKwh(toYuanKwh(row.summary.max)) }}
                    </span>
                  </template>
                </el-table-column>
                <el-table-column
                  label="最低（元/kWh）"
                  min-width="130"
                  align="right"
                >
                  <template #default="{ row }">
                    <span class="val-valley">
                      {{ formatYuanKwh(toYuanKwh(row.summary.min)) }}
                    </span>
                  </template>
                </el-table-column>
                <el-table-column
                  label="峰谷差（分/kWh）"
                  min-width="140"
                  align="right"
                >
                  <template #default="{ row }">{{
                    formatLi(row.summary.spread, 1)
                  }}</template>
                </el-table-column>
                <el-table-column width="86" align="right">
                  <template #default>
                    <span class="link-cell">查看 ›</span>
                  </template>
                </el-table-column>
              </el-table>

              <el-pagination
                v-if="pagination.pages > 1"
                class="pager"
                background
                layout="prev, pager, next"
                :total="pagination.total"
                :page-size="PAGE_SIZE"
                :current-page="pagination.page"
                @current-change="dayPage = $event"
              />

              <div v-if="selectedDay" class="day-detail">
                <div class="detail-head">
                  <h2 class="sec-title">
                    <span class="bar" />{{ selectedDay.date }} · 24 点日前价格
                    <el-tag
                      v-if="selectedDay.ext"
                      type="warning"
                      effect="plain"
                      size="small"
                    >
                      外推
                    </el-tag>
                  </h2>
                  <el-button text @click="selectedDate = ''">收起</el-button>
                </div>
                <SpotPriceChart :points="selectedDay.points" :height="300" />
                <div class="tbl-wrap detail-tbl">
                  <table class="data-table">
                    <thead>
                      <tr>
                        <th>时刻</th>
                        <th>时段</th>
                        <th>价格（元/kWh）</th>
                        <th>原始（厘/kWh）</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr v-for="row in selectedDay.points" :key="row.hour">
                        <td>{{ row.timeLabel }}</td>
                        <td>
                          <span
                            class="seg"
                            :style="{
                              color: row.segColor,
                              background: row.segBg,
                            }"
                          >
                            {{ row.segLabel }}
                          </span>
                        </td>
                        <td>{{ formatYuanKwh(row.yuan) }}</td>
                        <td class="muted">{{ formatLi(row.raw) }}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </template>
          </div>

          <p class="note">
            点击任意日期行可展开当日 24 点价格。日均价、最高、最低为当日 24
            点日前价计算值； 峰谷差 =（当日最高价 − 最低价）× 100，单位为分/kWh。展示价 = 原始价 ÷
            1000。 外推月份按 10 月同日形状生成，仅保留日内形态，日间均价被拉平。
          </p>
        </el-tab-pane>
      </el-tabs>
    </el-card>
  </div>
</template>

<script setup>
import { computed, nextTick, onMounted, ref, watch } from "vue";
import { ElMessage } from "element-plus";
import { Search } from "@element-plus/icons-vue";
import { useSigningConfigStore, SEGMENT_META } from "@/store/signingConfig";
import {
  buildHourRows,
  buildMonthOptions,
  filterDailyRows,
  formatHourRanges,
  formatLi,
  formatYuanKwh,
  paginateRows,
  summarize24,
  toYuanKwh,
} from "@/utils/spotPrice";
import { getDailyList, getDailyYears, getSpotRange } from "./api";
import SpotPriceChart from "./components/SpotPriceChart.vue";

const PAGE_SIZE = 30;
const availableYears = ref([]);
const yearValue = ref(null);

const configStore = useSigningConfigStore();
const activeTab = ref("month");
const overviewLoading = ref(false);
const dailyLoading = ref(false);

const actualMonthly = ref([]);
const forecast = ref(null);
const monthly = computed(() => forecast.value?.months || actualMonthly.value);
const monthValue = ref(null);
const monthOptions = computed(() =>
  buildMonthOptions(monthly.value, yearValue.value).filter(
    (option) => option.days > 0,
  ),
);
const currentMonth = computed(
  () => monthly.value.find((item) => item.month === monthValue.value) || null,
);
const currentMonthOption = computed(
  () =>
    monthOptions.value.find((option) => option.value === monthValue.value) ||
    null,
);

const monthHourRows = computed(() =>
  buildHourRows(currentMonth.value?.avg24, configStore.timeSegment),
);
const monthSummary = computed(() => {
  const summary = summarize24(
    currentMonth.value?.avg24,
    configStore.timeSegment,
  );
  const avgPrice = Number(currentMonth.value?.avg_price);
  return {
    ...summary,
    avg: Number.isFinite(avgPrice) ? avgPrice : summary.avg,
  };
});

const legendItems = computed(() =>
  SEGMENT_META.filter(
    (item) => (configStore.timeSegment[item.key] || []).length,
  ).map((item) => ({
    key: item.key,
    label: item.label,
    color: item.color,
    hours: formatHourRanges(configStore.timeSegment[item.key]),
  })),
);

const dayMonth = ref(null);
const currentDayOption = computed(
  () =>
    monthOptions.value.find((option) => option.value === dayMonth.value) ||
    null,
);
const dayKeyword = ref("");
const dayPage = ref(1);
const dailyItems = ref([]);
const selectedDate = ref("");

const dayRows = computed(() =>
  dailyItems.value.map((item) => ({
    ...item,
    points: buildHourRows(item.prices, configStore.timeSegment),
    summary: summarize24(item.prices, configStore.timeSegment),
  })),
);
const filteredRows = computed(() =>
  filterDailyRows(dayRows.value, dayKeyword.value),
);
const pagination = computed(() =>
  paginateRows(filteredRows.value, dayPage.value, PAGE_SIZE),
);
const selectedDay = computed(
  () => dayRows.value.find((item) => item.date === selectedDate.value) || null,
);

async function loadOverview() {
  const year = yearValue.value;
  if (!year) return;
  overviewLoading.value = true;
  actualMonthly.value = [];
  forecast.value = null;
  monthValue.value = null;
  dayMonth.value = null;
  dailyItems.value = [];
  selectedDate.value = "";
  try {
    const res = await getSpotRange(`${year}-01-01`, `${year}-12-31`);
    const data = res.data?.data || {};
    const months = (data.monthly || []).map((item) => ({
      month: item.month,
      days: item.days,
      dates: [],
      avg24: item.avg24 || [],
      avg_price: item.avg_price,
      month_price: item.month_price,
      ext: item.source !== "actual",
      ext_days: item.ext_days || 0,
      actual_days: item.actual_days || 0,
      source: item.source,
      ext_note: item.source === "actual" ? "" : "真实优先，缺失日期外推",
    }));
    const dailyByMonth = {};
    for (const row of data.daily || []) {
      const month = Number(row.date.slice(5, 7));
      if (!dailyByMonth[month]) dailyByMonth[month] = [];
      dailyByMonth[month].push(row);
    }
    forecast.value = {
      ...data,
      months,
      ext_months: months.filter((item) => item.ext).map((item) => item.month),
      daily_by_month: dailyByMonth,
      available: data.complete,
    };
    actualMonthly.value = months.filter((item) => item.source === "actual");

    if (months.length) {
      const actualSorted = [...actualMonthly.value].sort(
        (a, b) => a.month - b.month,
      );
      const fallbackSorted = [...months].sort((a, b) => a.month - b.month);
      const latestActual =
        actualSorted.length > 0
          ? actualSorted[actualSorted.length - 1].month
          : null;
      const extMonths = forecast.value.ext_months;
      const latest =
        latestActual != null && extMonths.includes(latestActual + 1)
          ? latestActual + 1
          : (latestActual ?? fallbackSorted[fallbackSorted.length - 1].month);
      monthValue.value = latest;
      dayMonth.value = latest;
    }
  } catch (error) {
    actualMonthly.value = [];
    forecast.value = null;
    ElMessage.error(error.response?.data?.error || "日前电价数据加载失败");
  } finally {
    overviewLoading.value = false;
  }
}

async function loadDaily(month) {
  const year = yearValue.value;
  if (!month || !year) {
    dailyItems.value = [];
    return;
  }

  const forecastRows = forecast.value?.daily_by_month?.[month];
  if (forecastRows?.length) {
    dailyLoading.value = false;
    dailyItems.value = forecastRows;
    return;
  }

  dailyLoading.value = true;
  try {
    const res = await getDailyList(year, 1, 100, month);
    const data = res.data?.data || {};
    dailyItems.value = [...(data.items || [])].sort((a, b) =>
      a.date.localeCompare(b.date),
    );
  } catch (error) {
    dailyItems.value = [];
    ElMessage.error(error.response?.data?.error || "逐日电价加载失败");
  } finally {
    dailyLoading.value = false;
  }
}

watch(dayMonth, (month) => {
  dayPage.value = 1;
  selectedDate.value = "";
  loadDaily(month);
});

watch(dayKeyword, () => {
  dayPage.value = 1;
  selectedDate.value = "";
});

function handleOpenDay(row) {
  selectedDate.value = row.date;
  nextTick(() => {
    document
      .querySelector(".day-detail")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  });
}

async function loadYears() {
  try {
    const res = await getDailyYears();
    availableYears.value = (res.data?.data || [])
      .map(Number)
      .filter((year) => Number.isInteger(year))
      .sort((a, b) => a - b);
  } catch (error) {
    availableYears.value = [];
    ElMessage.error(error.response?.data?.error || "日前电价年份加载失败");
  }
  if (!availableYears.value.length) return;
  // 默认沿用原来的 2026 口径；没有 2026 时取最新已同步年份
  yearValue.value = availableYears.value.includes(2026)
    ? 2026
    : availableYears.value[availableYears.value.length - 1];
}

watch(yearValue, (year, previous) => {
  if (!year || year === previous) return;
  loadOverview();
});

onMounted(() => {
  configStore.load();
  loadYears();
});
</script>

<style scoped>
.spot-price-page {
  padding: 20px 24px 40px;
  width: 100%;
  box-sizing: border-box;
  min-height: inherit;
  background:
    radial-gradient(
      900px 340px at 0% 0%,
      rgba(219, 234, 254, 0.6),
      rgba(219, 234, 254, 0) 70%
    ),
    linear-gradient(180deg, #f7f9fc 0%, #edf1f7 100%);
}
.page-head {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
}
.title-mark {
  display: flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: 38px;
  height: 38px;
  border-radius: 11px;
  background: linear-gradient(135deg, #2f6fd0 0%, #5b9be6 100%);
  color: #fff;
  font-size: 18px;
  box-shadow: 0 6px 14px -6px rgba(47, 111, 208, 0.55);
}
.head-text {
  min-width: 0;
}
.page-title {
  margin: 0 0 3px;
  font-size: 21px;
  font-weight: 700;
  letter-spacing: -0.2px;
  color: #16202b;
}
.page-sub {
  margin: 0;
  font-size: 12.5px;
  letter-spacing: 0.1px;
  color: #6b7a8c;
}
.section-card {
  border-radius: 12px;
}
.spot-tabs :deep(.el-tabs__header) {
  margin-bottom: 18px;
}
.spot-tabs :deep(.el-tabs__item) {
  font-size: 14px;
  font-weight: 600;
  color: #41505f;
}
.spot-tabs :deep(.el-tabs__item.is-active) {
  color: #2f6fd0;
}
.toolbar {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 18px;
}
.field-label {
  font-size: 13px;
  font-weight: 600;
  color: #41505f;
}
.toolbar-note {
  font-size: 12.5px;
  color: #8a97a5;
}
.toolbar-note b {
  color: #b07a1c;
}
.search-input {
  width: 220px;
}
.kpis {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
  margin-bottom: 20px;
}
.kpi {
  background: #f8fafc;
  border: 1px solid #eef2f7;
  border-radius: 11px;
  padding: 14px 16px;
}
.kpi-label {
  font-size: 12px;
  font-weight: 600;
  color: #41505f;
}
.kpi-value {
  margin-top: 5px;
  font-size: 22px;
  font-weight: 800;
  color: #16202b;
}
.kpi-value small {
  margin-left: 3px;
  font-size: 11px;
  font-weight: 600;
  color: #8a97a5;
}
.kpi.main .kpi-value {
  color: #1d4f9e;
}
.kpi.peak .kpi-value {
  color: #dc2626;
}
.kpi.valley .kpi-value {
  color: #0f766e;
}
.legend {
  display: flex;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
  margin-top: 8px;
  font-size: 12px;
  color: #41505f;
}
.legend-item {
  display: inline-flex;
  align-items: center;
}
.legend-item i {
  display: inline-block;
  width: 10px;
  height: 10px;
  margin-right: 5px;
  border-radius: 2px;
}
.legend-item em {
  margin-left: 4px;
  font-style: normal;
  color: #8a97a5;
}
.legend-note {
  color: #a3b0be;
}
.sec-title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 20px 0 14px;
  font-size: 15px;
  color: #16202b;
}
.sec-title .bar {
  display: inline-block;
  width: 4px;
  height: 16px;
  border-radius: 3px;
  background: #2f6fd0;
}
.tbl-wrap {
  max-height: 460px;
  overflow: auto;
  border: 1px solid #eef2f7;
  border-radius: 10px;
}
.data-table {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
  font-size: 12.5px;
}
.data-table th,
.data-table td {
  padding: 9px 12px;
  text-align: left;
  white-space: nowrap;
  border-bottom: 1px solid #eef2f7;
}
.data-table thead th {
  position: sticky;
  top: 0;
  z-index: 2;
  background: #f8fafc;
  font-size: 11.5px;
  font-weight: 700;
  color: #41505f;
}
.data-table tbody tr:hover td {
  background: #fafcff;
}
.muted {
  color: #8a97a5;
}
.seg {
  display: inline-block;
  padding: 1px 8px;
  border-radius: 10px;
  font-size: 11px;
  font-weight: 600;
}
.note {
  margin-top: 12px;
  font-size: 12px;
  color: #8a97a5;
  line-height: 1.7;
}
.ext-banner {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  padding: 9px 12px;
  border: 1px solid #f3d9a4;
  border-radius: 8px;
  background: #fff8e8;
  font-size: 12.5px;
  color: #a06a12;
}
.ext-banner i {
  font-size: 14px;
}
.ext-tag {
  margin-left: 6px;
}
.day-body {
  min-height: 180px;
}
.day-table {
  width: 100%;
}
.day-table :deep(.el-table__row) {
  cursor: pointer;
}
.day-table :deep(.el-table__cell) {
  font-size: 12.5px;
}
.val-peak {
  color: #dc2626;
  font-weight: 600;
}
.val-valley {
  color: #0f766e;
  font-weight: 600;
}
.link-cell {
  color: #2f6fd0;
  font-weight: 600;
}
.pager {
  margin-top: 16px;
  justify-content: center;
}
.day-detail {
  margin-top: 18px;
  padding-top: 16px;
  border-top: 1px dashed #e3e9f0;
}
.detail-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
}
.detail-head .sec-title {
  margin-top: 0;
}
.detail-tbl {
  margin-top: 14px;
  max-height: 380px;
}
@media (max-width: 900px) {
  .kpis {
    grid-template-columns: repeat(2, 1fr);
  }
}
</style>
