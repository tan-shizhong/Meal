import { defineConfig } from 'vite';

export default defineConfig({
  // 使用相对路径，确保部署到 GitHub Pages 的任意子路径（如 /repo/）都能正确加载资源
  base: './',
  server: {
    host: true,
    port: 4173,
  },
});
