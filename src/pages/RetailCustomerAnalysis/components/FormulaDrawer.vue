<template>
  <el-drawer
    v-model="visible"
    direction="rtl"
    :size="drawerSize"
    :with-header="false"
    class="formula-drawer"
    destroy-on-close
  >
    <div class="drawer-head">
      <div class="head-text">
        <h3>计算逻辑与数据来源</h3>
        <p>本页所有指标均由后端计算；以下为口径说明，静态规则，不读取当前客户数据。</p>
      </div>
      <el-button text circle aria-label="关闭" @click="visible = false">
        <i class="bi bi-x-lg" />
      </el-button>
    </div>

    <div class="drawer-body">
      <section v-for="section in sections" :key="section.id" class="drawer-section">
        <div class="section-title">{{ section.title }}</div>
        <p class="section-summary">{{ section.summary }}</p>
        <FormulaCard
          v-for="item in section.items"
          :key="item.name"
          :item="item"
          @source-click="visible = false"
        />
      </section>
    </div>
  </el-drawer>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import FormulaCard from "@/components/FormulaCard.vue";
import { formulaSections } from "@/pages/FormulaDocPage/formulas";

const props = defineProps({
    modelValue: { type: Boolean, default: false },
});
const emit = defineEmits(["update:modelValue"]);

const visible = computed({
    get: () => props.modelValue,
    set: (value) => emit("update:modelValue", value),
});

const sections = computed(() =>
    formulaSections.filter((section) => section.id === "usage-analysis")
);

const drawerSize = ref("920px");
const updateSize = () => {
    drawerSize.value = window.innerWidth < 1100 ? "92%" : "920px";
};

onMounted(() => {
    updateSize();
    window.addEventListener("resize", updateSize);
});
onBeforeUnmount(() => {
    window.removeEventListener("resize", updateSize);
});
</script>

<style>
.formula-drawer .el-drawer__body {
    padding: 0;
}
</style>

<style scoped>
.drawer-head {
    position: sticky;
    top: 0;
    z-index: 2;
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
    padding: 18px 22px 14px;
    background: #fff;
    border-bottom: 1px solid #eef2f7;
}
.head-text h3 {
    margin: 0 0 4px;
    font-size: 18px;
    font-weight: 700;
    color: #16202b;
}
.head-text p {
    margin: 0;
    font-size: 12px;
    line-height: 1.6;
    color: #8b95a5;
}
.drawer-body {
    padding: 18px 22px 40px;
    background: #f7f9fc;
}
.drawer-section {
    margin-bottom: 22px;
}
.section-title {
    font-size: 15px;
    font-weight: 700;
    color: #16202b;
}
.section-summary {
    margin: 4px 0 12px;
    font-size: 12px;
    color: #6b7a8c;
}
</style>
