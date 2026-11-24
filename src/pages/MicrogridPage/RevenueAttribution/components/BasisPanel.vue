<template>
  <section class="rev-card rev-basis">
    <header class="rev-card-head">
      <span class="bar"></span>
      <h2>核算依据与确认状态</h2>
    </header>

    <table class="rev-table rev-basis-table">
      <colgroup>
        <col style="width: 23%" />
        <col style="width: 31%" />
        <col />
      </colgroup>
      <thead>
        <tr>
          <th>收益类型</th>
          <th>确认状态</th>
          <th>说明</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in rows" :key="row.type">
          <td>
            <span class="basis-type">
              <i :class="row.icon"></i>{{ row.type }}
            </span>
          </td>
          <td>
            <span class="rev-pill" :class="`pill-${row.tone}`">{{ row.badge }}</span>
          </td>
          <td class="basis-desc">{{ row.desc }}</td>
        </tr>
        <tr class="basis-foot">
          <td colspan="3">
            <span class="foot-item">
              <i class="bi bi-file-earmark-text"></i>基线与口径：<b>同口径负荷与电价</b>
            </span>
            <span class="foot-sep">|</span>
            <span class="foot-item">
              <i class="bi bi-database-check"></i>计量数据 + 调度日志 + 月度账单。
            </span>
          </td>
        </tr>
      </tbody>
    </table>
  </section>
</template>

<script setup>
defineProps({
  rows: {
    type: Array,
    required: true,
  },
});
</script>
