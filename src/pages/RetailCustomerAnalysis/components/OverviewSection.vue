<template>
  <div>
    <div class="kpi-strip">
      <KpiCard
        label="统计区间"
        :value="rangeText"
        :sub="rangeSub"
      />
      <KpiCard
        label="累计电量"
        :value="fmt(data?.overview?.total_mwh)"
        unit="MWh"
        sub="统计期累计用电量"
      />
      <KpiCard
        label="日均电量"
        :value="fmt(data?.overview?.avg_daily_mwh)"
        unit="MWh"
        sub="按有数据天数平均"
      />
      <KpiCard
        label="最大分时电量"
        :value="fmt(data?.overview?.max_hour?.value)"
        unit="MWh"
        :sub="pointText(data?.overview?.max_hour)"
      />
      <KpiCard
        label="最小分时电量"
        :value="fmt(data?.overview?.min_hour?.value)"
        unit="MWh"
        :sub="pointText(data?.overview?.min_hour)"
      />
      <KpiCard
        label="平均负荷"
        :value="fmt(data?.overview?.avg_load_mw, 3)"
        unit="MW"
        sub="累计电量 / 有效小时数"
      />
    </div>

    <div v-if="!calendarDays.length" class="empty-inline">当月暂无用电数据</div>
    <div v-else class="calendar-block">
      <div class="calendar-card">
        <div class="block-head">
          <span class="block-title">电量日历</span>
          <span class="block-sub">
            {{ data.calendar.year }}年{{ data.calendar.month }}月 · 合计
            {{ fmt(data.calendar.total_mwh) }} MWh
            <template v-if="data.calendar.extrapolated_days">
              · 含补全 {{ data.calendar.extrapolated_days }} 天
            </template>
          </span>
        </div>
        <div class="week-head">
          <span v-for="w in weekLabels" :key="w">{{ w }}</span>
        </div>
        <div class="day-grid">
          <div v-for="n in leadingBlanks" :key="'b' + n" class="day-cell is-blank" />
          <div
            v-for="cell in calendarCells"
            :key="cell.date || `d-${cell.day}`"
            class="day-cell"
            :class="{
              'is-empty': !cell.has_data,
              'is-selected': cell.date === selectedDate,
            }"
            :style="cell.has_data ? { background: cellBackground(cell) } : undefined"
            @click="cell.has_data && (selectedDate = cell.date)"
          >
            <span class="day-num">{{ cell.day }}</span>
            <span v-if="cell.has_data" class="day-value">{{ fmt(cell.total_mwh, 1) }}</span>
            <span v-if="cell.is_extrapolated" class="ext-dot" title="补全日" />
          </div>
        </div>
        <div class="legend">
          <span>低</span>
          <i v-for="color in palette" :key="color" :style="{ background: color }" />
          <span>高</span>
          <span class="legend-empty"><i /> 无数据</span>
        </div>
      </div>

      <div class="day-chart-card">
        <div class="block-head">
          <span class="block-title">{{ selectedDate }} 分时电量</span>
          <span class="block-sub">
            合计 {{ fmt(selectedDay?.total_mwh) }} MWh
            <el-tag v-if="selectedDay?.is_extrapolated" size="small" type="warning" effect="plain">
              补全
            </el-tag>
          </span>
        </div>
        <EChart :option="dayChartOption" height="300px" />
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, ref, watch } from "vue";
import EChart from "./EChart.vue";
import KpiCard from "./KpiCard.vue";
import { fmt, hourLabel } from "../utils";

const props = defineProps({
    data: { type: Object, default: null },
});

const palette = ["#e2f1e6", "#eef4da", "#fdf3d8", "#fbe4c2", "#f6cfa5"];
const weekLabels = ["一", "二", "三", "四", "五", "六", "日"];

const calendarDays = computed(() => props.data?.calendar?.days || []);
const dayMap = computed(() => {
    const map = new Map();
    for (const item of calendarDays.value) map.set(String(item.day), item);
    return map;
});
const firstWeekday = computed(() => {
    const year = Number(props.data?.calendar?.year);
    const month = Number(props.data?.calendar?.month);
    if (!year || !month) return 0;
    return (new Date(year, month - 1, 1).getDay() + 6) % 7;
});
const leadingBlanks = computed(() => firstWeekday.value);
// 按自然日补齐整月，缺失日期显示为空单元格，保证日历对齐
const calendarCells = computed(() => {
    const year = Number(props.data?.calendar?.year);
    const month = Number(props.data?.calendar?.month);
    if (!year || !month) return calendarDays.value;
    const total = new Date(year, month, 0).getDate();
    return Array.from({ length: total }, (_, index) => {
        const day = index + 1;
        return dayMap.value.get(String(day)) || { day, has_data: false };
    });
});
const availableValues = computed(() =>
    calendarDays.value.filter((item) => item.has_data).map((item) => Number(item.total_mwh) || 0)
);
const valueRange = computed(() => {
    const values = availableValues.value;
    if (!values.length) return { min: 0, max: 0 };
    return { min: Math.min(...values), max: Math.max(...values) };
});
const selectedDate = ref("");

watch(
    () => props.data?.month,
    () => {
        selectedDate.value = props.data?.range?.start || calendarDays.value[0]?.date || "";
    },
    { immediate: true }
);

const selectedDay = computed(() =>
    (props.data?.days || []).find((item) => item.date === selectedDate.value)
);

const rangeText = computed(() => {
    const range = props.data?.range;
    if (!range?.start) return "—";
    return `${range.start} 至 ${range.end}`;
});
const rangeSub = computed(() => {
    const range = props.data?.range;
    if (!range?.days) return "暂无数据";
    return `${range.days} 天 / ${range.hour_points} 个小时点`;
});

const pointText = (point) => {
    if (!point) return "无数据";
    return `${point.date} ${hourLabel(point.hour)}`;
};

const cellBackground = (cell) => {
    const { min, max } = valueRange.value;
    const value = Number(cell.total_mwh) || 0;
    if (max === min) return palette[2];
    const ratio = (value - min) / (max - min);
    const index = Math.min(palette.length - 1, Math.floor(ratio * palette.length));
    return palette[index];
};

const dayChartOption = computed(() => {
    const hours = selectedDay.value?.hours || [];
    return {
        grid: { left: 44, right: 18, top: 20, bottom: 30 },
        tooltip: {
            trigger: "axis",
            formatter: (params) => {
                const item = params?.[0];
                return `${item?.axisValue ?? ""}<br/>${fmt(item?.value)} MWh`;
            },
        },
        xAxis: {
            type: "category",
            data: hours.map((_, index) => hourLabel(index)),
            axisLabel: { fontSize: 10, color: "#94a3b8", interval: 1 },
            axisLine: { lineStyle: { color: "#e2e8f0" } },
            axisTick: { show: false },
        },
        yAxis: {
            type: "value",
            name: "MWh",
            nameTextStyle: { color: "#94a3b8", fontSize: 10 },
            axisLabel: { fontSize: 10, color: "#94a3b8" },
            splitLine: { lineStyle: { color: "#f1f5f9" } },
        },
        series: [
            {
                type: "bar",
                data: hours.map((value) => (value === null ? null : Number(value))),
                barMaxWidth: 14,
                itemStyle: { color: "#3f9b63", borderRadius: [3, 3, 0, 0] },
            },
        ],
    };
});
</script>

<style scoped>
.kpi-strip {
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: 12px;
}
.calendar-block {
    display: grid;
    grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr);
    gap: 16px;
    margin-top: 16px;
}
.calendar-card,
.day-chart-card {
    background: #fff;
    border: 1px solid #e8edf3;
    border-radius: 10px;
    padding: 16px;
}
.block-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 12px;
}
.block-title {
    font-size: 14px;
    font-weight: 600;
    color: #1f2937;
}
.block-sub {
    font-size: 11px;
    color: #94a3b8;
    display: inline-flex;
    align-items: center;
    gap: 6px;
}
.week-head {
    display: grid;
    grid-template-columns: repeat(7, 1fr);
    font-size: 11px;
    color: #94a3b8;
    text-align: center;
    margin-bottom: 6px;
}
.day-grid {
    display: grid;
    grid-template-columns: repeat(7, 1fr);
    gap: 5px;
}
.day-cell {
    position: relative;
    min-height: 46px;
    border-radius: 6px;
    padding: 5px 7px;
    display: flex;
    flex-direction: column;
    gap: 3px;
    cursor: pointer;
    border: 1px solid transparent;
    background: #f8fafc;
}
.day-cell.is-blank {
    background: transparent;
    cursor: default;
}
.day-cell.is-empty {
    background: #f8fafc;
    cursor: default;
}
.day-cell.is-selected {
    border-color: #e8a33d;
    box-shadow: 0 0 0 1px #e8a33d inset;
}
.day-num {
    font-size: 11px;
    color: #64748b;
    line-height: 1;
}
.day-value {
    font-size: 12px;
    font-weight: 600;
    color: #334155;
    font-variant-numeric: tabular-nums;
    margin-top: auto;
}
.ext-dot {
    position: absolute;
    top: 5px;
    right: 5px;
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: #e8a33d;
}
.legend {
    display: flex;
    align-items: center;
    gap: 4px;
    margin-top: 10px;
    font-size: 10px;
    color: #94a3b8;
}
.legend i {
    width: 18px;
    height: 7px;
    border-radius: 2px;
    display: inline-block;
}
.legend-empty {
    margin-left: 12px;
    display: inline-flex;
    align-items: center;
    gap: 4px;
}
.legend-empty i {
    background: #f1f5f9;
    width: 12px;
    height: 7px;
}
.empty-inline {
    margin-top: 16px;
    padding: 26px;
    text-align: center;
    color: #94a3b8;
    font-size: 13px;
    background: #fff;
    border: 1px dashed #e2e8f0;
    border-radius: 10px;
}
@media (max-width: 1200px) {
    .kpi-strip {
        grid-template-columns: repeat(3, minmax(0, 1fr));
    }
    .calendar-block {
        grid-template-columns: 1fr;
    }
}
</style>
