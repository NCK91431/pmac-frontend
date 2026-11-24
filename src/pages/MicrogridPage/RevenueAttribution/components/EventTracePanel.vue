<template>
  <section class="rev-card rev-trace">
    <header class="rev-card-head">
      <span class="bar"></span>
      <h2>运行事件与收益追溯</h2>
      <span class="rev-head-hint" v-if="events.length">共 {{ events.length }} 条示例事件 · 可滚动查看</span>
    </header>

    <div class="rev-table-scroll">
      <table class="rev-table rev-event-table">
        <colgroup>
          <col style="width: 25%" />
          <col style="width: 14%" />
          <col style="width: 18%" />
          <col style="width: 14%" />
          <col style="width: 16%" />
          <col style="width: 13%" />
        </colgroup>
        <thead>
          <tr>
            <th>运行时段</th>
            <th>工厂</th>
            <th>调度动作</th>
            <th>收益归因</th>
            <th>确认金额</th>
            <th>状态</th>
          </tr>
        </thead>
        <tbody v-if="events.length">
          <tr
            v-for="(event, index) in events"
            :key="event.key"
            :class="{ selected: index === selected }"
            @click="$emit('update:selected', index)"
          >
            <td class="time-cell">{{ event.time }}</td>
            <td>{{ event.factory }}</td>
            <td>{{ event.action }}</td>
            <td>{{ event.attribution }}</td>
            <td class="amount-cell">{{ event.amountText }}</td>
            <td>
              <span class="status-dot" :class="`dot-${event.status.tone}`"></span>
              <span class="status-text">{{ event.status.label }}</span>
            </td>
          </tr>
        </tbody>
        <tbody v-else>
          <tr>
            <td colspan="6" class="rev-empty">当前工厂暂无示例事件</td>
          </tr>
        </tbody>
      </table>
    </div>

    <p class="rev-footnote">
      <i class="bi bi-info-circle"></i>明细为抽样示例事件，单次金额不构成月度合计；需量按月入账，不计入每日收益累加。
    </p>
  </section>
</template>

<script setup>
defineProps({
  events: {
    type: Array,
    required: true,
  },
  selected: {
    type: Number,
    default: 0,
  },
});

defineEmits(["update:selected"]);
</script>
