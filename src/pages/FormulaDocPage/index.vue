<template>
    <div class="formula-doc-page">
        <PageHeader
            title="签约指导公式与数据来源"
            subtitle="价格单位 元/MWh，电量单位 MWh，金额在页面按万元展示；本页为静态口径说明，不读取当前配置。"
            icon="bi bi-journal-text"
        />

        <div class="doc-layout">
            <nav class="doc-nav">
                <button
                    v-for="section in formulaSections"
                    :key="section.id"
                    type="button"
                    :class="{ active: activeId === section.id }"
                    @click="scrollTo(section.id)"
                >
                    {{ section.title }}
                </button>
            </nav>

            <main class="doc-body">
                <section
                    v-for="section in formulaSections"
                    :id="section.id"
                    :key="section.id"
                    class="doc-section"
                >
                    <h3>{{ section.title }}</h3>
                    <p class="section-summary">{{ section.summary }}</p>

                    <FormulaCard
                        v-for="item in section.items"
                        :key="item.name"
                        :item="item"
                    />
                </section>
            </main>
        </div>
    </div>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref } from "vue";
import PageHeader from "@/components/PageHeader.vue";
import FormulaCard from "@/components/FormulaCard.vue";
import { formulaSections } from "./formulas";

const activeId = ref(formulaSections[0]?.id || "");
let observer = null;

const scrollTo = (id) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
};

onMounted(() => {
    observer = new IntersectionObserver(
        (entries) => {
            const visible = entries
                .filter((entry) => entry.isIntersecting)
                .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
            if (visible[0]) activeId.value = visible[0].target.id;
        },
        { rootMargin: "-96px 0px -55% 0px", threshold: [0, 0.2, 1] }
    );
    formulaSections.forEach((section) => {
        const el = document.getElementById(section.id);
        if (el) observer.observe(el);
    });
});

onBeforeUnmount(() => {
    observer?.disconnect();
    observer = null;
});
</script>

<style scoped>
.formula-doc-page {
    padding: 20px 24px 56px;
    min-height: inherit;
    background:
        radial-gradient(900px 340px at 0% 0%, rgba(219, 234, 254, 0.6), rgba(219, 234, 254, 0) 70%),
        linear-gradient(180deg, #f7f9fc 0%, #edf1f7 100%);
}

.doc-layout {
    display: flex;
    align-items: flex-start;
    gap: 20px;
    max-width: 1120px;
    margin: 0 auto;
}

.doc-nav {
    position: sticky;
    top: 88px;
    flex: none;
    width: 208px;
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 12px;
    border: 1px solid #e6ebf2;
    border-radius: 12px;
    background: #fff;
    box-shadow: 0 2px 10px -6px rgba(15, 35, 65, 0.18);
}

.doc-nav button {
    padding: 8px 10px;
    border: none;
    border-radius: 8px;
    background: transparent;
    font-size: 13px;
    line-height: 1.4;
    text-align: left;
    color: #4a586b;
    cursor: pointer;
    transition: background 0.15s ease, color 0.15s ease;
}

.doc-nav button:hover {
    background: #f2f6fc;
    color: #1f5fae;
}

.doc-nav button.active {
    background: #e8f1fd;
    color: #1f5fae;
    font-weight: 600;
}

.doc-body {
    flex: 1;
    min-width: 0;
}

.doc-section {
    scroll-margin-top: 88px;
    margin-bottom: 28px;
}

.doc-section h3 {
    margin: 0 0 4px;
    font-size: 17px;
    font-weight: 700;
    color: #16202b;
}

.section-summary {
    margin: 0 0 12px;
    font-size: 12.5px;
    color: #6b7a8c;
}

@media (max-width: 960px) {
    .doc-layout {
        flex-direction: column;
        gap: 12px;
    }

    .doc-nav {
        position: static;
        width: 100%;
        flex-direction: row;
        flex-wrap: nowrap;
        overflow-x: auto;
        padding: 8px;
    }

    .doc-nav button {
        flex: none;
        white-space: nowrap;
    }

    .doc-section {
        scroll-margin-top: 16px;
    }
}

@media (max-width: 640px) {
    .formula-doc-page {
        padding: 14px 12px 40px;
    }

    .formula {
        white-space: normal;
    }
}
</style>
