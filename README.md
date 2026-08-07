# 饭搭子菜单 · 本地版（App）

一个个人记录做饭餐饮的小应用。所有数据保存在**本机浏览器**（IndexedDB），无需后端、无需联网、无需账号，开箱即用，适合一个人或一家人日常记录「今天做什么菜、花了多少钱、哪些菜最受欢迎」。

## 功能

- **菜品库**：记录每道菜的图片、分类、标签、推荐度（1–5 星）、评价、备注、成本金额和点单次数。支持按分类筛选、关键词搜索，点单最多的菜自动进入 TOP 榜。
- **本次菜单**：像购物车一样把想做的菜加入当次聚餐计划，调整份数，自动统计菜品数、总份数、平均推荐度和总金额。
- **历史清单**：从菜单生成一份完整的聚餐清单，记录时间、人数、菜品明细和总金额；支持复制文字版方便分享，生成后还能继续调整数量。
- **数据管理**：支持导出 JSON 备份、导入恢复，方便换手机或换浏览器时迁移数据。

## 技术栈

- 原生 JavaScript（ES Module）+ Vite 构建
- 数据持久化：浏览器 IndexedDB（离线、本地）
- 可打包为 Android App：Capacitor

## 本地运行

```bash
npm install        # 安装依赖
npm run dev        # 本地开发模式，默认 http://localhost:4173
npm run build      # 构建到 dist/ 目录
npm run preview    # 预览构建产物
```

直接用浏览器打开 `npm run dev` 或 `npm run preview` 启动后的地址即可使用，无需任何额外配置。首次打开会自动写入 3 道示例菜品。

## 打包成 Android App（可选）

```bash
npm run build          # 先构建 web 产物
npm run cap:add:android # 添加 Android 平台（首次需要）
npm run cap:sync        # 同步 web 产物到原生工程
npm run android:open    # 用 Android Studio 打开，构建安装包
```

## 数据说明

- 数据只保存在当前浏览器中，清除浏览器数据或换设备会丢失，请定期使用「导出备份」功能保存。
- 导入备份会覆盖当前设备上的全部数据，请确认后再操作。

## 部署到 GitHub Pages（免费静态托管）

本仓库已配置 GitHub Actions 自动构建并部署到 GitHub Pages，推送代码即上线。数据仍保存在**每个人各自的手机/浏览器本地**（IndexedDB），不会上传到任何云端。

1. 在 GitHub 上新建一个仓库（仓库名随意，例如 `meal-diary`）。
2. 本地初始化并提交（仓库已带 `.gitignore`，不会提交 `node_modules`/`dist`）：
   ```bash
   git init
   git add .
   git commit -m "init meal diary app"
   git branch -M main
   git remote add origin https://github.com/你的用户名/你的仓库名.git
   git push -u origin main
   ```
3. 在仓库 **Settings → Pages** 中，将 Source 设为 **GitHub Actions**。
4. 首次推送后，Actions 会自动构建并部署；完成后在 `https://你的用户名.github.io/你的仓库名/` 即可访问。
5. 以后修改代码，只需 `git push`，GitHub Pages 会自动更新。

> 手机使用：用手机浏览器打开上面的网址，安卓选「安装应用 / 添加到主屏幕」、iOS 选「分享 → 添加到主屏幕」，就能像 App 一样放在桌面使用。

