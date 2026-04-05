<template>
  <footer class="footer">
    <div class="footer-content">
      <Heart :size="16" class="heart-icon" />
      <span>Built by</span>
      <a href="#" class="team-link">Lattice Team</a>
    </div>
    <p class="copyright">2026 Minecraft Server Aggregator</p>
  </footer>
</template>

<script setup>
import { Heart } from 'lucide-vue-next'
</script>

<style scoped>
.footer {
  text-align: center;
  padding: 40px 20px 20px;
  border-top: 1px solid rgba(255, 255, 255, 0.06);
}

.footer-content {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  color: rgba(255, 255, 255, 0.5);
  font-size: 0.9rem;
}

.heart-icon {
  color: rgb(244, 63, 94);
}

.team-link {
  color: rgba(255, 255, 255, 0.9);
  text-decoration: none;
  font-weight: 500;
  transition: opacity 0.3s;
}

.team-link:hover {
  opacity: 0.8;
}

.copyright {
  color: rgba(255, 255, 255, 0.3);
  font-size: 0.8rem;
  margin-top: 8px;
}
</style>
