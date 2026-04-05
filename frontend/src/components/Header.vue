<template>
  <header class="header">
    <div class="logo-wrapper">
      <Pickaxe class="logo-icon" :size="48" :stroke-width="1.5" />
    </div>
    <h1 class="title">Minecraft Server Aggregator</h1>
    <p class="subtitle">
      聚合多个服务端核心数据源，提供统一的查询 API
    </p>
    <div class="team-badge">
      <Sparkles :size="16" />
      <span>Lattice Team</span>
    </div>
  </header>
</template>

<script setup>
import { Pickaxe, Sparkles } from 'lucide-vue-next'
</script>

<style scoped>
.header {
  text-align: center;
  margin-bottom: 60px;
  animation: fadeInUp 0.8s ease-out;
}

.logo-wrapper {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 80px;
  height: 80px;
  background: rgba(255, 255, 255, 0.1);
  backdrop-filter: blur(20px);
  border-radius: 24px;
  margin-bottom: 24px;
  border: 1px solid rgba(255, 255, 255, 0.15);
  animation: floating 3s ease-in-out infinite;
}

.logo-icon {
  color: white;
}

.title {
  font-size: 2.8rem;
  font-weight: 700;
  color: white;
  margin-bottom: 16px;
  letter-spacing: -0.02em;
}

.subtitle {
  font-size: 1.1rem;
  color: rgba(255, 255, 255, 0.7);
  max-width: 500px;
  margin: 0 auto;
  line-height: 1.7;
}

.team-badge {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  background: rgba(255, 255, 255, 0.08);
  backdrop-filter: blur(10px);
  padding: 8px 20px;
  border-radius: 50px;
  color: rgba(255, 255, 255, 0.9);
  font-size: 0.85rem;
  margin-top: 24px;
  border: 1px solid rgba(255, 255, 255, 0.1);
}

.floating {
  animation: floating 3s ease-in-out infinite;
}

@keyframes floating {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-8px); }
}

@keyframes fadeInUp {
  from {
    opacity: 0;
    transform: translateY(30px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@media (max-width: 768px) {
  .title {
    font-size: 2rem;
  }
  .subtitle {
    font-size: 1rem;
  }
}
</style>
