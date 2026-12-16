<template>
  <div>
    <div v-if="!months.length" class="empty-block">
      该客户暂无用电数据，请先到「数据上传」页导入。
    </div>
    <template v-else>
      <div class="customer-head">
        <div class="avatar">{{ avatarText }}</div>
        <div class="customer-main">
          <div class="customer-name">{{ customer?.customer_name || "—" }}</div>
          <div class="customer-sub">
            数据区间 {{ range.start || "—" }} ~ {{ range.end || "—" }} · 共
            {{ range.record_count || 0 }} 条逐时记录（含补全）
          </div>
        </div>
        <el-tag v-if="customer?.customer_code" type="info" effect="plain" size="small">
          用户编码 {{ customer.customer_code }}
        </el-tag>
      </div>

      <div class="kpi-strip">
        <KpiCard label="数据月份" :value="summary.months_count || 0" unit="个月" sub="真实 + 外推补全月份" />
        <KpiCard label="累计用电" :value="fmt(summary.total_mwh)" unit="MWh" sub="全部月份合计（含补全）" />
        <KpiCard
          label="最大月用电"
          :value="fmt(summary.max_month?.mwh)"
          unit="MWh"
          :sub="summary.max_month?.label || '—'"
          value-class="is-red"
        />
        <KpiCard label="日均用电" :value="fmt(summary.avg_daily_mwh)" unit="MWh/日" sub="累计电量 / 有数据天数" />
      </div>

      <div class="chart-card">
        <div class="chart-head">
          <span class="chart-title">
            月度用电量对比
            <span class="chart-sub">
              合计 {{ fmt(summary.total_mwh) }} MWh
              <template v-if="summary.max_month">
                · {{ summary.max_month.label }} 为用电高峰
              </template>
            </span>
          </span>
          <span class="legend-note">
            <i class="dot-blue" />真实
            <i class="dot-orange" />含补全
          </span>
        </div>
        <EChart :option="chartOption" :height="chartHeight" />
      </div>
    </template>
  </div>
</template>

<script setup>
import { computed } from "vue";
import EChart from "./EChart.vue";
import KpiCard from "./KpiCard.vue";
import { fmt } from "../utils";

const props = defineProps({
    data: { type: Object, default: null },
});

const months = computed(() => props.data?.months || []);
const summary = computed(() => props.data?.summary || {});
const range = computed(() => props.data?.range || {});
const customer = computed(() => props.data?.customer || null);

const avatarText = computed(() => {
    const name = customer.value?.customer_name || "";
    return name ? name.slice(0, 1) : "客";
});

const chartHeight = computed(() => (months.value.length > 14 ? "420px" : "360px"));

const chartOption = computed(() => {
    const showLabel = months.value.length <= 16;
    return {
        tooltip: {
            trigger: "axis",
            axisPointer: { type: "shadow" },
            formatter: (params) => {
                const item = params?.[0];
                if (!item) return "";
                const month = months.value[item.dataIndex];
                const suffix = month?.is_extrapolated ? "（含补全）" : "";
                return `${month?.label || item.axisValue}${suffix}<br/>${fmt(item.value)} MWh`;
            },
        },
        grid: { left: 56, right: 20, top: 26, bottom: months.value.length > 14 ? 58 : 34 },
        xAxis: {
            type: "category",
            data: months.value.map((item) => item.ym),
            axisLabel: { fontSize: 10, color: "#94a3b8", interval: 0, rotate: months.value.length > 14 ? 30 : 0 },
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
        dataZoom:
            months.value.length > 14
                ? [
                      { type: "inside", start: 0, end: 100 },
                      { type: "slider", height: 16, bottom: 8, start: 0, end: 100 },
                  ]
                : [],
        series: [
            {
                type: "bar",
                barMaxWidth: 34,
                label: {
                    show: showLabel,
                    position: "top",
                    formatter: (params) => fmt(params.value, 0),
                    fontSize: 10,
                    color: "#64748b",
                },
                data: months.value.map((item) => ({
                    value: item.mwh,
                    itemStyle: {
                        color: item.is_extrapolated ? "#e8a33d" : "#3b82f6",
                        borderRadius: [3, 3, 0, 0],
                    },
                })),
            },
        ],
    };
});
</script>

<style scoped>
.customer-head {
    display: flex;
    align-items: center;
    gap: 14px;
    background: #fff;
    border: 1px solid #e8edf3;
    border-radius: 10px;
    padding: 16px 18px;
}
.avatar {
    width: 44px;
    height: 44px;
    border-radius: 10px;
    background: #e8f2fb;
    color: #2563eb;
    font-size: 18px;
    font-weight: 700;
    display: flex;
    align-items: center;
    justify-content: center;
}
.customer-main {
    flex: 1;
    min-width: 0;
}
.customer-name {
    font-size: 18px;
    font-weight: 700;
    color: #1f2937;
}
.customer-sub {
    margin-top: 4px;
    font-size: 11px;
    color: #94a3b8;
}
.kpi-strip {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 12px;
    margin-top: 14px;
}
.chart-card {
    margin-top: 14px;
    background: #fff;
    border: 1px solid #e8edf3;
    border-radius: 10px;
    padding: 16px;
}
.chart-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    margin-bottom: 6px;
}
.chart-title {
    font-size: 14px;
    font-weight: 600;
    color: #1f2937;
}
.chart-sub {
    margin-left: 8px;
    font-size: 11px;
    font-weight: 400;
    color: #94a3b8;
}
.legend-note {
    font-size: 11px;
    color: #94a3b8;
    display: inline-flex;
    align-items: center;
    gap: 4px;
}
.legend-note i {
    width: 9px;
    height: 9px;
    border-radius: 2px;
    display: inline-block;
}
.dot-blue {
    background: #3b82f6;
    margin-left: 6px;
}
.dot-orange {
    background: #e8a33d;
    margin-left: 8px;
}
.empty-block {
    padding: 60px 20px;
    text-align: center;
    color: #94a3b8;
    font-size: 13px;
    background: #fff;
    border: 1px dashed #e2e8f0;
    border-radius: 10px;
}
@media (max-width: 1100px) {
    .kpi-strip {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
}
</style>
