<template>
  <article class="formula-card">
    <h4>{{ item.name }}</h4>
    <div class="formula" v-html="item.formula" />

    <div v-if="item.vars?.length" class="meta">
      <div class="meta-label">变量含义</div>
      <ul class="meta-list">
        <li v-for="line in item.vars" :key="line" v-html="line" />
      </ul>
    </div>

    <div v-if="item.sources?.length" class="meta">
      <div class="meta-label">数据来源</div>
      <ul class="meta-list">
        <li v-for="src in item.sources" :key="src.label">
          <router-link v-if="src.to" :to="src.to" @click="$emit('source-click', src)">
            {{ src.label }}
          </router-link>
          <span v-else>{{ src.label }}</span>
        </li>
      </ul>
    </div>

    <p v-for="note in item.notes || []" :key="note" class="note">{{ note }}</p>
  </article>
</template>

<script setup>
defineProps({
    item: { type: Object, required: true },
});
defineEmits(["source-click"]);
</script>

<style scoped>
.formula-card {
    margin-bottom: 14px;
    padding: 16px 18px;
    border: 1px solid #e6ebf2;
    border-radius: 12px;
    background: #fff;
    box-shadow: 0 2px 10px -8px rgba(15, 35, 65, 0.22);
}

.formula-card h4 {
    margin: 0 0 10px;
    font-size: 14px;
    font-weight: 600;
    color: #1f2d3d;
}

.formula {
    margin-bottom: 12px;
    padding: 12px 14px;
    border: 1px solid #dbe8fa;
    border-radius: 9px;
    background: #f5f9ff;
    font-family: "SFMono-Regular", "Menlo", "Consolas", monospace;
    font-size: 13px;
    line-height: 1.9;
    color: #1c3d66;
    overflow-x: auto;
    white-space: nowrap;
}

.formula :deep(.frac) {
    display: inline-flex;
    flex-direction: column;
    vertical-align: middle;
    margin: 0 2px;
    text-align: center;
    white-space: normal;
}

.formula :deep(.frac .num) {
    padding: 0 3px;
    border-bottom: 1px solid currentColor;
}

.formula :deep(.frac .den) {
    padding: 0 3px;
}

.meta {
    display: grid;
    grid-template-columns: 64px minmax(0, 1fr);
    gap: 4px 12px;
    margin: 0 0 10px;
    font-size: 12.5px;
    line-height: 1.75;
}

.meta-label {
    color: #8b95a5;
    white-space: nowrap;
}

.meta-list {
    margin: 0;
    padding: 0;
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
}

.meta-list li {
    position: relative;
    padding-left: 11px;
    color: #3c4a5c;
    word-break: break-word;
}

.meta-list li::before {
    content: "";
    position: absolute;
    left: 0;
    top: 0.74em;
    width: 4px;
    height: 4px;
    border-radius: 50%;
    background: #c7d2e0;
}

.meta-list li a {
    color: #2f6fd0;
    text-decoration: none;
}

.meta-list li a:hover {
    text-decoration: underline;
}

.note {
    margin: 4px 0 0;
    padding-left: 10px;
    border-left: 2px solid #d7e3f4;
    font-size: 12px;
    line-height: 1.7;
    color: #7a869a;
}

@media (max-width: 640px) {
    .meta {
        grid-template-columns: 1fr;
        gap: 2px;
    }
    .meta-label {
        margin-top: 4px;
    }
}
</style>
