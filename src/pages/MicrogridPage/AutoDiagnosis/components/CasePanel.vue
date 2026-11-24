<template>
  <section class="dg-card dg-case">
    <header class="dg-case-head">
      <div class="dg-case-heading">
        <h3 class="dg-case-title">
          <span class="dg-title-bar"></span>
          可核查案例<span class="dg-sep">｜</span>{{ data.factory }}{{ data.title }}
        </h3>
        <p class="dg-case-meta">
          事件 {{ data.eventId }} / {{ date }} {{ data.window }} /
          {{ data.plan }}
        </p>
      </div>
      <div class="dg-case-badges">
        <span class="dg-chip chip-blue">演示案例</span>
        <span class="dg-chip" :class="`chip-${data.status.tone}`">
          {{ data.status.label }}
        </span>
      </div>
    </header>

    <div class="dg-case-body">
      <div class="dg-case-chart">
        <TrendChart :chart="data.chart" />
      </div>

      <aside class="dg-impact" id="dg-impact">
        <h4 class="dg-impact-title">收益影响估算</h4>
        <p class="dg-impact-value">
          <span class="dg-yen">¥</span>{{ data.calc.total.toLocaleString() }}
        </p>
        <ul class="dg-impact-rows">
          <li v-for="row in data.calc.rows" :key="row">{{ row }}</li>
        </ul>
        <p class="dg-impact-note">{{ data.calc.note }}</p>
        <p class="dg-impact-disclaimer">{{ data.calc.disclaimer }}</p>
      </aside>
    </div>

    <div class="dg-case-cols">
      <div class="dg-cause" id="dg-cause">
        <h4 class="dg-panel-title">可能原因与排查方向</h4>
        <dl class="dg-cause-list">
          <div v-for="row in data.causes" :key="row.cause" class="dg-cause-row">
            <dt>{{ row.cause }}</dt>
            <dd>{{ row.finding }}</dd>
          </div>
        </dl>
        <p class="dg-cause-note">{{ data.causeNote }}</p>
      </div>

      <div class="dg-action" id="dg-action">
        <h4 class="dg-panel-title">
          处理建议与执行边界
          <span class="dg-panel-tag">拟交付</span>
        </h4>
        <ol class="dg-action-list">
          <li v-for="(item, i) in data.actions" :key="item">
            <span class="dg-action-no">{{ i + 1 }}</span>
            <span>{{ item }}</span>
          </li>
        </ol>
        <div class="dg-action-foot">
          <button type="button" class="dg-approve" @click="$emit('approve')">
            控制策略须人工审批
          </button>
        </div>
      </div>
    </div>

    <div class="dg-recovery" id="dg-recovery">
      <header class="dg-recovery-head">
        <h4 class="dg-panel-title">
          恢复跟踪<span class="dg-sep">｜</span>同口径复核
        </h4>
        <button type="button" class="dg-evidence-link" @click="$emit('evidence')">
          查看证据
        </button>
      </header>

      <div class="dg-timeline">
        <div
          v-for="(mile, i) in data.recovery.milestones"
          :key="`mile-${i}`"
          class="dg-mile"
          :class="{ done: mile.done, last: i === data.recovery.milestones.length - 1 }"
        >
          <span class="dg-mile-dot"></span>
          <span class="dg-mile-time">{{ mile.time }}</span>
          <span class="dg-mile-label">{{ mile.label }}</span>
        </div>
      </div>

      <p class="dg-recovery-headline">{{ data.recovery.headline }}</p>
      <p class="dg-recovery-note">{{ data.recovery.note }}</p>
      <p class="dg-recovery-basis">
        核查依据：{{ data.evidence.join(" · ") }}
      </p>
    </div>
  </section>
</template>

<script setup>
import TrendChart from "./TrendChart.vue";

defineProps({
  data: { type: Object, required: true },
  date: { type: String, default: "" },
});

defineEmits(["evidence", "approve"]);
</script>
