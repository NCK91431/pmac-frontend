<template>
  <el-drawer
    :model-value="modelValue"
    size="720px"
    :title="title"
    destroy-on-close
    @update:model-value="(value) => emit('update:modelValue', value)"
  >
    <ContractDetailContent :contract="contract" :loading="loading" />

    <template #footer>
      <div v-if="showFileAction" class="drawer-footer">
        <span class="footer-gap" />
        <el-button @click="emit('open-file')">查看原合同</el-button>
      </div>
    </template>
  </el-drawer>
</template>

<script setup>
import ContractDetailContent from "./ContractDetailContent.vue";

defineProps({
    modelValue: { type: Boolean, default: false },
    contract: { type: Object, default: null },
    loading: { type: Boolean, default: false },
    showFileAction: { type: Boolean, default: true },
    title: { type: String, default: "合同详情" },
});

const emit = defineEmits(["update:modelValue", "open-file"]);
</script>

<style scoped>
.drawer-footer {
    display: flex;
    align-items: center;
    gap: 8px;
}
.footer-gap {
    flex: 1;
}
</style>
