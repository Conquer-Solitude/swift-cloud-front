<!-- 启动页：会话校验期间显示的加载界面。 -->
<template>
  <div class="boot-screen">
    <div class="boot-card">
      <div class="brand-badge">SC</div>
      <div class="boot-title">SwiftCloud 私有网盘</div>
      <div class="boot-sub">正在校验会话状态...</div>
    </div>
  </div>
</template>

<style scoped>
.boot-screen {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--canvas);
  padding: 24px;
}

.boot-card {
  text-align: center;
  color: #163347;
}

.boot-title {
  margin-top: 12px;
  font-size: 20px;
  font-weight: 600;
}

.boot-sub {
  margin-top: 6px;
  font-size: 13px;
  color: var(--muted);
}
</style>

