<template>
  <div>
    <div class="kpi-strip">
      <KpiCard label="平均分时电量" :value="fmt(kpi?.avg_mwh, 3)" unit="MWh" sub="24 个小时点的平均用电量" />
      <KpiCard
        label="最大分时电量"
        :value="fmt(kpi?.max?.value, 3)"
        unit="MWh"
        :sub="kpi?.max ? `发生于 ${hourLabel(kpi.max.hour)}` : '—'"
      />
      <KpiCard
        label="最小分时电量"
        :value="fmt(kpi?.min?.value, 3)"
        unit="MWh"
        :sub="kpi?.min ? `发生于 ${hourLabel(kpi.min.hour)}` : '—'"
      />
      <KpiCard
        label="小时电量变异系数"
        :value="pct(kpi?.cv)"
        value-class="is-red"
        sub="标准差 / 均值，越小说明各时段用电越平稳"
      />
      <KpiCard
        label="电量与价格相关系数"
        :value="fmt(kpi?.corr, 3)"
        value-class="is-red"
        sub="负值：用电多的时段电价低，用电更划算"
      />
      <KpiCard
        label="价格偏离度"
        :value="pct(kpi?.price_deviation)"
        value-class="is-red"
        hint="电量加权均价 = Σ(小时电量 × 小时均价) ÷ Σ小时电量；算术均价 = Σ小时均价 ÷ 24；价格偏离度 = (电量加权均价 − 算术均价) ÷ 算术均价 × 100%"
        sub="小时电量加权均价相对算术均价"
      />
    </div>

    <div class="chart-card">
      <div class="chart-head">
        <span class="chart-title">小时电量与现货均价曲线</span>
        <span class="chart-caption">柱：各小时平均电量（MWh）　线：各小时平均电价（元/MWh）</span>
      </div>
      <EChart :option="chartOption" height="320px" />
    </div>
  </div>
</template>

<script setup>
import { computed } from "vue";
import EChart from "./EChart.vue";
import KpiCard from "./KpiCard.vue";
import { fmt, hourLabel, pct } from "../utils";

const props = defineProps({
    data: { type: Object, default: null },
});

const kpi = computed(() => props.data?.hourly?.kpi || null);
const items = computed(() => props.data?.hourly?.items || []);

const chartOption = computed(() => ({
    tooltip: {
        trigger: "axis",
        formatter: (params) => {
            const list = params || [];
            if (!list.length) return "";
            const lines = [list[0].axisValue];
            for (const item of list) {
                const unit = item.seriesName === "小时平均电量" ? " MWh" : " 元/MWh";
                lines.push(`${item.marker}${item.seriesName}：${fmt(item.value, 3)}${unit}`);
            }
            return lines.join("<br/>");
        },
    },
    legend: {
        top: 0,
        right: 0,
        icon: "circle",
        itemWidth: 8,
        itemHeight: 8,
        textStyle: { fontSize: 11, color: "#64748b" },
    },
    grid: { left: 52, right: 58, top: 36, bottom: 34 },
    xAxis: {
        type: "category",
        data: items.value.map((item) => hourLabel(item.hour)),
        axisLabel: { fontSize: 10, color: "#94a3b8", interval: 1 },
        axisLine: { lineStyle: { color: "#e2e8f0" } },
        axisTick: { show: false },
    },
    yAxis: [
        {
            type: "value",
            name: "MWh",
            nameTextStyle: { color: "#94a3b8", fontSize: 10 },
            axisLabel: { fontSize: 10, color: "#94a3b8" },
            splitLine: { lineStyle: { color: "#f1f5f9" } },
        },
        {
            type: "value",
            name: "元/MWh",
            nameTextStyle: { color: "#94a3b8", fontSize: 10 },
            axisLabel: { fontSize: 10, color: "#94a3b8" },
            splitLine: { show: false },
        },
    ],
    series: [
        {
            name: "小时平均电量",
            type: "bar",
            data: items.value.map((item) => item.avg_mwh),
            barMaxWidth: 16,
            itemStyle: { color: "#3f9b63", borderRadius: [3, 3, 0, 0] },
        },
        {
            name: "小时平均电价",
            type: "line",
            yAxisIndex: 1,
            data: items.value.map((item) => item.avg_price),
            smooth: true,
            showSymbol: false,
            lineStyle: { width: 2, color: "#e8a33d" },
            itemStyle: { color: "#e8a33d" },
        },
    ],
}));
</script>

<style scoped>
.kpi-strip {
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: 12px;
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
    gap: 8px;
}
.chart-title {
    font-size: 14px;
    font-weight: 600;
    color: #1f2937;
}
.chart-caption {
    font-size: 11px;
    color: #94a3b8;
}
@media (max-width: 1200px) {
    .kpi-strip {
        grid-template-columns: repeat(3, minmax(0, 1fr));
    }
}
</style>
