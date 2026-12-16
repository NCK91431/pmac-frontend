<template>
  <div class="pv-grid">
    <div class="pv-card">
      <div class="block-title">分时电量占比</div>
      <EChart :option="pieOption" height="270px" />
    </div>
    <div class="pv-card">
      <div class="block-title">分时结构明细</div>
      <div class="pv-list">
        <div v-for="item in rows" :key="item.key" class="pv-item">
          <div class="pv-line">
            <span class="dot" :style="{ background: item.color }" />
            <span class="pv-name">{{ item.label }}</span>
            <span class="pv-ratio">{{ pct(item.ratio) }}</span>
          </div>
          <div class="pv-bar">
            <span
              class="pv-bar-inner"
              :style="{ width: barWidth(item.ratio), background: item.color }"
            />
          </div>
          <div class="pv-mwh">{{ fmt(item.mwh) }} MWh</div>
        </div>
      </div>
      <p class="pv-note">
        峰段用电占比越高，在现货市场价格机制下用电成本压力越大；谷段占比越高，曲线的时段价值越明显。
      </p>
    </div>
  </div>
</template>

<script setup>
import { computed } from "vue";
import EChart from "./EChart.vue";
import { fmt, pct } from "../utils";

const props = defineProps({
    data: { type: Object, default: null },
});

const rows = computed(() => {
    const pv = props.data?.peak_valley || {};
    return [
        { key: "peak", label: "峰段（含尖段）", mwh: pv.peak?.mwh, ratio: pv.peak?.ratio, color: "#e8a33d" },
        { key: "flat", label: "平段", mwh: pv.flat?.mwh, ratio: pv.flat?.ratio, color: "#3b82f6" },
        { key: "valley", label: "谷段", mwh: pv.valley?.mwh, ratio: pv.valley?.ratio, color: "#2f8f57" },
    ];
});

const barWidth = (ratio) => {
    const value = Number(ratio);
    if (!Number.isFinite(value)) return "0%";
    return `${Math.max(0, Math.min(1, value)) * 100}%`;
};

const pieOption = computed(() => ({
    tooltip: {
        trigger: "item",
        formatter: (params) =>
            `${params.name}<br/>${fmt(params.value)} MWh（${params.percent}%）`,
    },
    legend: {
        bottom: 0,
        icon: "circle",
        itemWidth: 8,
        itemHeight: 8,
        textStyle: { fontSize: 11, color: "#64748b" },
    },
    series: [
        {
            type: "pie",
            radius: ["48%", "70%"],
            center: ["50%", "45%"],
            avoidLabelOverlap: true,
            label: {
                formatter: "{b}\n{d}%",
                fontSize: 11,
                color: "#475569",
            },
            labelLine: { length: 10, length2: 8 },
            data: rows.value
                .filter((item) => Number(item.mwh) > 0)
                .map((item) => ({
                    name: item.label,
                    value: item.mwh,
                    itemStyle: { color: item.color },
                })),
        },
    ],
}));
</script>

<style scoped>
.pv-grid {
    display: grid;
    grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
    gap: 16px;
}
.pv-card {
    background: #fff;
    border: 1px solid #e8edf3;
    border-radius: 10px;
    padding: 16px;
}
.block-title {
    font-size: 14px;
    font-weight: 600;
    color: #1f2937;
}
.pv-list {
    margin-top: 8px;
    display: flex;
    flex-direction: column;
    gap: 14px;
}
.pv-line {
    display: flex;
    align-items: center;
    gap: 7px;
    font-size: 12px;
    color: #475569;
}
.dot {
    width: 8px;
    height: 8px;
    border-radius: 2px;
}
.pv-name {
    flex: 1;
}
.pv-ratio {
    font-size: 16px;
    font-weight: 700;
    color: #1f2937;
    font-variant-numeric: tabular-nums;
}
.pv-bar {
    height: 8px;
    border-radius: 4px;
    background: #f1f5f9;
    margin-top: 6px;
    overflow: hidden;
}
.pv-bar-inner {
    display: block;
    height: 100%;
    border-radius: 4px;
}
.pv-mwh {
    margin-top: 4px;
    font-size: 11px;
    color: #94a3b8;
}
.pv-note {
    margin: 16px 0 0;
    font-size: 11px;
    line-height: 1.7;
    color: #94a3b8;
}
@media (max-width: 1100px) {
    .pv-grid {
        grid-template-columns: 1fr;
    }
}
</style>
