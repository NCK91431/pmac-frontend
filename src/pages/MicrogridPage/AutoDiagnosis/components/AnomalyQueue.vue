<template>
  <section class="dg-card dg-queue">
    <header class="dg-card-head">
      <h3 class="dg-card-title">跨工厂异常队列</h3>
      <p class="dg-card-sub">按影响与紧急程度排序 · {{ items.length }} 项待复核</p>
    </header>

    <div class="dg-queue-list">
      <button
        v-for="item in items"
        :key="item.id"
        type="button"
        class="dg-queue-item"
        :class="{ active: item.id === selectedId }"
        @click="$emit('select', item.id)"
      >
        <p class="dg-queue-name">
          <strong>{{ item.factory }}</strong>
          <span class="dg-sep">|</span>
          {{ item.title }}
        </p>
        <p class="dg-queue-meta">
          <span v-if="item.impact > 0">
            {{ item.time }} · 影响估算 ¥{{ item.impact.toLocaleString() }}
          </span>
          <span v-else>{{ item.time }}</span>
        </p>
        <p class="dg-queue-desc">{{ item.summary }}</p>
      </button>

      <p v-if="items.length === 0" class="dg-queue-empty">当前筛选下暂无待复核异常</p>
    </div>

    <div class="dg-team">
      <h4 class="dg-team-title">
        <span class="dg-title-bar"></span>
        减少多工厂运营人力（拟交付）
      </h4>
      <div class="dg-team-grid">
        <div class="dg-team-item">
          <p class="dg-team-name">自动巡检</p>
          <p class="dg-team-desc">持续发现偏差</p>
        </div>
        <div class="dg-team-item">
          <p class="dg-team-name">聚合证据</p>
          <p class="dg-team-desc">减少跨系统查数</p>
        </div>
        <div class="dg-team-item">
          <p class="dg-team-name">分级派单</p>
          <p class="dg-team-desc">聚焦高影响事项</p>
        </div>
        <div class="dg-team-item">
          <p class="dg-team-name">恢复复核</p>
          <p class="dg-team-desc">自动汇总验收结果</p>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup>
defineProps({
  items: { type: Array, default: () => [] },
  selectedId: { type: String, default: "" },
});

defineEmits(["select"]);
</script>
