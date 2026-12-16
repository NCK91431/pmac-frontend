<template>
  <section class="analysis-section">
    <div class="section-head">
      <div class="title-wrap">
        <div v-if="eyebrow" class="eyebrow">{{ eyebrow }}</div>
        <div class="title-row">
          <h3 class="section-title">{{ title }}</h3>
          <span v-if="subtitle" class="section-subtitle">{{ subtitle }}</span>
        </div>
        <div class="underline" />
      </div>
      <div class="head-actions">
        <slot name="actions" />
      </div>
    </div>
    <slot />
  </section>
</template>

<script setup>
defineProps({
    eyebrow: { type: String, default: "" },
    title: { type: String, required: true },
    subtitle: { type: String, default: "" },
});
</script>

<style scoped>
.analysis-section {
    margin-top: 22px;
}
.section-head {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 16px;
    margin-bottom: 12px;
}
.eyebrow {
    font-size: 11px;
    letter-spacing: 0.18em;
    color: #94a3b8;
    text-transform: uppercase;
}
.title-row {
    display: flex;
    align-items: baseline;
    gap: 12px;
    flex-wrap: wrap;
}
.section-title {
    margin: 4px 0 0;
    font-size: 19px;
    font-weight: 700;
    color: #16324f;
}
.section-subtitle {
    font-size: 12px;
    color: #94a3b8;
}
.underline {
    width: 34px;
    height: 3px;
    margin-top: 7px;
    border-radius: 2px;
    background: #e8a33d;
}
.head-actions {
    display: flex;
    align-items: center;
    gap: 8px;
}
</style>
