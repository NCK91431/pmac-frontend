<template>
  <div>
    <div class="kpi-strip">
      <KpiCard label="日电量均值" :value="fmt(kpi?.avg_mwh)" unit="MWh" sub="统计期内每日用电量平均值" />
      <KpiCard
        label="最大日电量"
        :value="fmt(kpi?.max?.value)"
        unit="MWh"
        :sub="kpi?.max?.date ? `发生于 ${kpi.max.date}` : '—'"
      />
      <KpiCard
        label="最小日电量"
        :value="fmt(kpi?.min?.value)"
        unit="MWh"
        :sub="kpi?.min?.date ? `发生于 ${kpi.min.date}` : '—'"
      />
      <KpiCard
        label="日电量变异系数"
        :value="pct(kpi?.cv)"
        value-class="is-red"
        sub="标准差 / 均值，越小说明各日用电越稳定"
      />
      <KpiCard
        label="电量与价格相关系数"
        :value="fmt(kpi?.corr, 3)"
        value-class="is-red"
        sub="负值：电量高的日子电价低，用电更划算"
      />
      <KpiCard
        label="价格偏离度"
        :value="pct(kpi?.price_deviation)"
        value-class="is-red"
        hint="电量加权均价 = Σ(日电量 × 日均价) ÷ Σ日电量；算术均价 = Σ日均价 ÷ 天数；价格偏离度 = (电量加权均价 − 算术均价) ÷ 算术均价 × 100%"
        sub="电量加权均价相对算术均价"
      />
    </div>

    <div class="chart-card">
      <div class="chart-head">
        <span class="chart-title">日电量与现货价格曲线</span>
        <span class="chart-caption">柱：日电量（MWh）　线：日均价（元/MWh）</span>
      </div>
      <EChart :option="chartOption" height="320px" />
    </div>
  </div>
</template>

<script setup>
import { computed } from "vue";
import EChart from "./EChart.vue";
import KpiCard from "./KpiCard.vue";
import { dateLabel, fmt, pct } from "../utils";

const props = defineProps({
    data: { type: Object, default: null },
});

const kpi = computed(() => props.data?.daily?.kpi || null);
const items = computed(() => props.data?.daily?.items || []);

const chartOption = computed(() => ({
    tooltip: {
        trigger: "axis",
        formatter: (params) => {
            const list = params || [];
            if (!list.length) return "";
            const lines = [list[0].axisValue];
            for (const item of list) {
                const unit = item.seriesName === "日电量" ? " MWh" : " 元/MWh";
                lines.push(`${item.marker}${item.seriesName}：${fmt(item.value)}${unit}`);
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
        data: items.value.map((item) => dateLabel(item.date)),
        axisLabel: { fontSize: 10, color: "#94a3b8", interval: "auto" },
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
            name: "日电量",
            type: "bar",
            data: items.value.map((item) => item.mwh),
            barMaxWidth: 16,
            itemStyle: { color: "#3f9b63", borderRadius: [3, 3, 0, 0] },
        },
        {
            name: "日均价",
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
