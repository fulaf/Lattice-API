<template>
  <div class="stats-row">
    <div class="stat-item">
      <div class="stat-icon">
        <Server :size="24" />
      </div>
      <div class="stat-value">{{ stats.servers }}</div>
      <div class="stat-label">Servers</div>
    </div>
    <div class="stat-item">
      <div class="stat-icon">
        <GitBranch :size="24" />
      </div>
      <div class="stat-value">{{ stats.versions }}</div>
      <div class="stat-label">Versions</div>
    </div>
    <div class="stat-item">
      <div class="stat-icon">
        <Package :size="24" />
      </div>
      <div class="stat-value">{{ stats.builds }}</div>
      <div class="stat-label">Builds</div>
    </div>
  </div>
</template>

<script setup>
import { Server, GitBranch, Package } from 'lucide-vue-next'

defineProps({
  stats: {
    type: Object,
    required: true
  }
})
</script>

<style scoped>
.stats-row {
  display: flex;
  justify-content: center;
  gap: 24px;
  margin: 40px 0;
  flex-wrap: wrap;
}

.stat-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  background: rgba(255, 255, 255, 0.08);
  backdrop-filter: blur(20px);
  border-radius: 20px;
  padding: 24px 40px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  min-width: 140px;
  transition: all 0.3s ease;
  animation: fadeInUp 0.8s ease-out;
}

.stat-item:hover {
  background: rgba(255, 255, 255, 0.12);
  transform: translateY(-4px);
}

.stat-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  background: rgba(255, 255, 255, 0.1);
  border-radius: 14px;
  color: rgba(255, 255, 255, 0.9);
}

.stat-value {
  font-size: 2.2rem;
  font-weight: 700;
  color: white;
}

.stat-label {
  color: rgba(255, 255, 255, 0.5);
  font-size: 0.85rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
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
  .stats-row {
    gap: 16px;
  }
  .stat-item {
    padding: 20px 28px;
    min-width: 100px;
  }
  .stat-value {
    font-size: 1.8rem;
  }
}
</style>
