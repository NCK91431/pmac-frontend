<template>
  <div class="rev-kpi-grid">
    <article
      v-for="card in cards"
      :key="card.key"
      class="rev-card rev-kpi"
      :class="`kpi-${card.tone}`"
    >
      <div class="rev-kpi-icon">
        <i :class="card.icon"></i>
      </div>
      <div class="rev-kpi-body">
        <div class="rev-kpi-label">{{ card.label }}</div>
        <div v-if="card.value" class="rev-kpi-value">
          {{ card.value }}<span class="rev-kpi-unit">{{ card.unit }}</span>
        </div>
        <div v-else class="rev-kpi-text">{{ card.text }}</div>
        <div v-if="card.sub" class="rev-kpi-sub">{{ card.sub }}</div>
      </div>
    </article>
  </div>
</template>

<script setup>
import { computed } from "vue";

const props = defineProps({
  kpi: {
    type: Object,
    required: true,
  },
});

const cards = computed(() => [
  {
    key: "total",
    label: "调度新增收益（已确认）",
    value: props.kpi.total.toFixed(2),
    unit: "万元",
    icon: "bi bi-coin",
    tone: "blue",
  },
  {
    key: "energy",
    label: "电度费节省",
    value: props.kpi.energy.toFixed(2),
    unit: "万元",
    icon: "bi bi-lightning-charge-fill",
    tone: "sky",
  },
  {
    key: "demand",
    label: "需量费节省",
    value: props.kpi.demand.toFixed(2),
    unit: "万元",
    icon: "bi bi-bar-chart-fill",
    tone: "purple",
    sub: "按月确认 · 不逐日累加",
  },
  {
    key: "asset",
    label: "资产原有收益",
    text: "单独列示",
    icon: "bi bi-database-fill",
    tone: "blue",
    sub: "不计入调度新增收益",
  },
]);
</script>
