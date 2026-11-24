<template>
  <section class="rev-card rev-composition">
    <header class="rev-card-head">
      <span class="bar"></span>
      <h2>收益构成与核算边界</h2>
    </header>

    <div class="rev-equation">
      <span class="eq-label">调度新增收益</span>
      <b class="c-blue">{{ data.kpi.total.toFixed(2) }}</b>
      <span class="eq-op">=</span>
      <span class="eq-label">电度费节省</span>
      <b class="c-blue">{{ data.kpi.energy.toFixed(2) }}</b>
      <span class="eq-op">+</span>
      <span class="eq-label">需量费节省</span>
      <b class="c-purple">{{ data.kpi.demand.toFixed(2) }}</b>
      <span class="eq-note">（万元）</span>
    </div>

    <div class="rev-stack-row">
      <div class="rev-stack">
        <div
          class="rev-seg seg-energy"
          :style="{ width: energyPct + '%' }"
          @click="activate('arbitrage')"
        >
          {{ data.kpi.energy.toFixed(2) }}
          <span class="seg-tip">
            电度费节省 {{ data.kpi.energy.toFixed(2) }} 万元 · 占比
            {{ energyPct.toFixed(1) }}%（示例）
          </span>
        </div>
        <div
          class="rev-seg seg-demand"
          :style="{ width: demandPct + '%' }"
          @click="activate('demand')"
        >
          {{ data.kpi.demand.toFixed(2) }}
          <span class="seg-tip">
            需量费节省 {{ data.kpi.demand.toFixed(2) }} 万元 · 占比
            {{ demandPct.toFixed(1) }}%（按月确认）
          </span>
        </div>
      </div>
      <div class="rev-stack-total">= {{ data.kpi.total.toFixed(2) }}</div>
    </div>

    <div class="rev-legend">
      <span><i class="rev-dot dot-blue"></i>电度费节省</span>
      <span><i class="rev-dot dot-purple"></i>需量费节省</span>
    </div>

    <div class="rev-divider"></div>

    <div class="rev-sub-label">电度费内部归因（不重复计价）</div>

    <div class="rev-attrib-grid">
      <button
        type="button"
        class="rev-attrib-card"
        :class="{ active: activeKey === 'arbitrage' }"
        @click="activate('arbitrage')"
      >
        <i class="bi bi-bar-chart-fill attrib-icon blue"></i>
        <div class="attrib-body">
          <div class="attrib-title">峰谷套利</div>
          <div class="attrib-value">
            {{ data.kpi.energy.toFixed(2) }} <span>万元</span><em>（示例）</em>
          </div>
        </div>
      </button>

      <button
        type="button"
        class="rev-attrib-card"
        :class="{ active: activeKey === 'solar' }"
        @click="activate('solar')"
      >
        <i class="bi bi-bar-chart-fill attrib-icon blue"></i>
        <div class="attrib-body">
          <div class="attrib-title">光伏新增消纳</div>
          <div class="attrib-value pending">— <em>待验证</em></div>
        </div>
      </button>

      <div class="rev-warn">
        <i class="bi bi-exclamation-circle-fill"></i>
        <p>现有项目测算未单独证明新增消纳收益，暂不填金额。</p>
      </div>
    </div>

    <p class="rev-attrib-note" v-if="activeNote">
      <i class="bi bi-info-circle"></i>{{ activeNote }}
    </p>

    <p class="rev-footnote">
      <i class="bi bi-info-circle"></i>消纳与套利仅拆分电度费节省，不与总额重复相加。
    </p>
  </section>
</template>

<script setup>
import { computed, ref } from "vue";

const props = defineProps({
  data: {
    type: Object,
    required: true,
  },
});

const activeKey = ref("");

const energyPct = computed(() =>
  props.data.kpi.total ? (props.data.kpi.energy / props.data.kpi.total) * 100 : 0,
);
const demandPct = computed(() =>
  props.data.kpi.total ? (props.data.kpi.demand / props.data.kpi.total) * 100 : 0,
);

const NOTES = {
  arbitrage: "峰谷套利：分时购电成本差额，已计入放电损耗抵扣（示例）。",
  solar: "光伏新增消纳：需补齐独立计量证据后才可确认金额，当前仅作待验证披露。",
  demand: "需量费节省：按月确认入账，不逐日累加，详见右侧“核算依据与确认状态”。",
};

const activeNote = computed(() => NOTES[activeKey.value] || "");

const activate = (key) => {
  activeKey.value = activeKey.value === key ? "" : key;
};
</script>
