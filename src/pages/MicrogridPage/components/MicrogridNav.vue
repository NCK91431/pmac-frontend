<template>
    <nav class="mg-nav">
        <router-link to="/microgrid" class="nav-logo">
            <i class="bi bi-lightning-charge-fill"></i>
            <span>派诺微电网</span>
        </router-link>
        <div class="nav-links">
            <router-link
                v-for="item in navItems"
                :key="item.path"
                :to="item.path"
                class="nav-link"
                :class="{ active: isActive(item) }"
                >{{ item.title }}</router-link
            >
        </div>
    </nav>
</template>

<script setup>
import { useRoute } from "vue-router";

const route = useRoute();

const navItems = [
    { path: "/microgrid", title: "首页", exact: true },
    { path: "/microgrid/solution", title: "解决方案" },
    { path: "/microgrid/products", title: "产品与系统" },
    { path: "/microgrid/advantages", title: "核心优势" },
    { path: "/microgrid/cases", title: "客户案例" },
    { path: "/microgrid/pilot", title: "试点流程" },
];

const isActive = (item) =>
    item.exact ? route.path === item.path : route.path.startsWith(item.path);
</script>

<style scoped>
.mg-nav {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    height: 64px;
    z-index: 100;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 40px;
    background: rgba(255, 255, 255, 0.75);
    backdrop-filter: blur(12px);
    border-bottom: 1px solid rgba(233, 238, 242, 0.9);
    box-shadow: 0 4px 20px -8px rgba(0, 60, 130, 0.15);
}

.nav-logo {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 1.2rem;
    font-weight: 800;
    color: #13294b;
    text-decoration: none;
}

.nav-logo i {
    color: #0072ff;
    font-size: 1.4rem;
}

.nav-links {
    display: flex;
    gap: 8px;
    overflow-x: auto;
}

.nav-link {
    position: relative;
    padding: 8px 16px;
    border-radius: 20px;
    color: #2d4a74;
    font-weight: 600;
    font-size: 0.95rem;
    text-decoration: none;
    white-space: nowrap;
    transition: all 0.3s;
}

.nav-link:hover {
    background: rgba(0, 114, 255, 0.08);
    color: #0072ff;
}

.nav-link.active {
    background: linear-gradient(90deg, #00c6ff 0%, #0072ff 100%);
    color: #fff;
    box-shadow: 0 6px 16px -6px rgba(0, 114, 255, 0.6);
}

@media (max-width: 768px) {
    .mg-nav {
        padding: 0 16px;
    }
    .nav-logo span {
        display: none;
    }
    .nav-link {
        padding: 6px 12px;
        font-size: 0.85rem;
    }
}
</style>
