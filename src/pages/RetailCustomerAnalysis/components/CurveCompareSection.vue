<template>
  <div>
    <div class="curve-cards">
      <div
        v-for="item in items"
        :key="item.key"
        class="curve-card"
        :style="{ '--accent': item.color }"
      >
        <div class="curve-name">
          <span class="dot" />{{ item.label }}
        </div>
        <div class="curve-price">
          {{ fmt(item.price) }}<span class="unit">元/MWh</span>
        </div>
        <div class="curve-sub">{{ subText(item) }}</div>
      </div>
    </div>

    <div class="chart-card">
      <div class="chart-head">
        <span class="chart-title">四类曲线月均价对比</span>
        <span class="chart-caption">单位：元/MWh</span>
      </div>
      <EChart :option="chartOption" height="300px" />
      <p class="foot-note">
        用户曲线按实际电量加权；统调、市场用户曲线按各自分时比例加权；直线曲线按各时段等量用电测算，即现货价格的算术平均值。
      </p>
    </div>
  </div>
</template>

<script setup>
import { computed } from "vue";
import EChart from "./EChart.vue";
import { fmt, isNum, pct } from "../utils";

const props = defineProps({
    data: { type: Object, default: null },
});

const palette = {
    user: "#2f8f57",
    bil: "#e8a33d",
    cent: "#3b82f6",
    flat: "#94a3b8",
};

const items = computed(() =>
    (props.data?.items || []).map((item) => ({
        ...item,
        color: palette[item.key] || "#94a3b8",
    }))
);

const subText = (item) => {
    if (item.key === "user") return "按实际电量加权";
    if (!isNum(item.diff)) return "暂无对比数据";
    const diff = Number(item.diff);
    if (Math.abs(diff) < 0.005) return "与用户曲线基本持平";
    const direction = diff > 0 ? "低" : "高";
    return `较用户曲线${direction} ${fmt(Math.abs(diff))} 元/MWh（${pct(
        Math.abs(Number(item.ratio) || 0)
    )}）`;
};

const chartOption = computed(() => {
    const values = items.value.map((item) => item.price).filter(isNum).map(Number);
    const minValue = values.length ? Math.min(...values) : 0;
    const maxValue = values.length ? Math.max(...values) : 1;
    const span = Math.max(maxValue - minValue, maxValue * 0.12, 1);
    return {
        tooltip: {
            trigger: "axis",
            axisPointer: { type: "shadow" },
            formatter: (params) => {
                const item = params?.[0];
                if (!item) return "";
                return `${item.name}<br/>${fmt(item.value)} 元/MWh`;
            },
        },
        grid: { left: 58, right: 20, top: 30, bottom: 40 },
        xAxis: {
            type: "category",
            data: items.value.map((item) => item.label),
            axisLabel: { fontSize: 11, color: "#64748b" },
            axisLine: { lineStyle: { color: "#e2e8f0" } },
            axisTick: { show: false },
        },
        yAxis: {
            type: "value",
            name: "元/MWh",
            nameTextStyle: { color: "#94a3b8", fontSize: 10 },
            min: Math.max(0, Math.floor((minValue - span * 0.4) / 5) * 5),
            axisLabel: { fontSize: 10, color: "#94a3b8" },
            splitLine: { lineStyle: { color: "#f1f5f9" } },
        },
        series: [
            {
                type: "bar",
                barMaxWidth: 96,
                label: {
                    show: true,
                    position: "top",
                    formatter: (params) => fmt(params.value),
                    fontSize: 11,
                    color: "#475569",
                },
                data: items.value.map((item) => ({
                    value: item.price,
                    itemStyle: {
                        color: item.color,
                        borderRadius: [4, 4, 0, 0],
                    },
                })),
            },
        ],
    };
});
</script>

<style scoped>
.curve-cards {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 12px;
}
.curve-card {
    position: relative;
    background: #fff;
    border: 1px solid #e8edf3;
    border-radius: 8px;
    padding: 14px 16px;
    overflow: hidden;
}
.curve-card::before {
    content: "";
    position: absolute;
    inset: 0 0 auto 0;
    height: 3px;
    background: var(--accent);
}
.curve-name {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    font-weight: 600;
    color: #475569;
}
.curve-name .dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--accent);
}
.curve-price {
    margin-top: 8px;
    font-size: 22px;
    font-weight: 700;
    color: #1f2937;
    font-variant-numeric: tabular-nums;
}
.curve-price .unit {
    margin-left: 3px;
    font-size: 11px;
    font-weight: 500;
    color: #94a3b8;
}
.curve-sub {
    margin-top: 6px;
    font-size: 11px;
    color: #94a3b8;
    line-height: 1.5;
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
.foot-note {
    margin: 8px 0 0;
    font-size: 11px;
    color: #94a3b8;
    line-height: 1.7;
}
@media (max-width: 1100px) {
    .curve-cards {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
}
</style>
