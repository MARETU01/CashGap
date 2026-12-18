# CashGap

[English](./README.md) · **简体中文** · [在线演示](https://maretu01.github.io/CashGap/)

CashGap 帮助小工作室在接单前判断现金能否撑到尾款到账。输入两笔候选订单的垫付金额和付款条件，即可比较不接新单、只接 A、只接 B、两单都接和先 B 后 A 五种方案的每周余额。

## 运行

**离线运行** — 如果已收到 `CashGap-Offline.html`，直接双击，用 Chrome 或 Edge 打开即可。离线版首次打开时显示英文，点击页眉的 **简体中文** 可切换语言。无需联网、安装 Node.js 或启动服务器。只有访问 GitHub 链接时才需要网络。

**在线运行** — 打开[在线演示](https://maretu01.github.io/CashGap/)。

**从源码运行** — 安装 Node.js 26 后，在包含 `package.json` 的项目根目录运行以下命令。

```sh
npm ci
npm run dev
```

打开 <http://localhost:6127/>。点击页眉的 **English** 或 **简体中文** 切换语言。

如需从源码生成单文件离线版，首次运行 `npm ci` 安装依赖，再执行 `npm run build:offline`。生成的 `offline/CashGap-Offline.html` 可单独复制到其他电脑使用。

## 试用示例

1. 点击 **加载示例**，打开 **账本假设**，确认当前现金为 ¥22,000，安全余额为 ¥7,000，然后关闭账本。
2. 查看 **只接 A**。第 9 周的余额比安全线低 ¥200，第 15 周降至 −¥3,000，第 16 周收到尾款后回升至 ¥22,200。
3. 在 **A 单谈判条件** 中查看两种独立的调整方式。保持账期不变，最低预付比例为 40%。保持预付比例不变，最长尾款账期为 49 天。
4. 将订单 A 的 **尾款账期** 从 98 天改为 49 天，确认结论变为 **可行**。展开 **对比更多方案** 可查看五种方案并导出 JSON。

**数据与 AI 工具披露**

示例使用模拟数据，现金垫付金额由用户填写。所有计算均在浏览器内完成，结果仅供演示。团队使用 OpenAI Codex 辅助编写和验证演示程序的代码。

<details>
<summary>预测规则</summary>

- 预付款在开工周到账，垫付金额按工期分摊到每周，精确到分。尾款到账周为完工周加上 `ceil(账期天数 / 7)`。每周末余额均达到安全线，方案才可行。
- 五种方案共用 8–20 周的预测窗口。订单收支、应收和各项支出的首次扣款周决定基础窗口。窗口内计入周期性支出，超过第 20 周的尾款不计入预测。保守情景将每笔应收推迟一周。
- 试算先 B 后 A 时，检查到基础窗口末周与该安排最后一笔收支所在周中较晚的一周。若 A 的垫付或尾款超出第 20 周，则跳过该安排。若可行安排需要更长的预测窗口，五种方案一起延长。

</details>

<details>
<summary>开发、GitHub Pages 与 Docker 部署</summary>

项目使用 React 19、Vite 8、Canvas 和 Lucide，已在 Node.js 26.14.0 和 npm 12.2.3 上验证。运行 `npm test` 测试计算规则，运行 `npm run build` 生成 `dist/`。停止开发服务器后，运行 `npm run preview`，在同一端口预览构建结果。

**GitHub Pages**

在[仓库的 Pages 设置](https://github.com/MARETU01/CashGap/settings/pages)中将 Source 设为 GitHub Actions，无需添加 Secret。推送到 `main` 后，工作流会安装依赖、运行测试、构建并发布 `dist/`。也可在 [Deploy to GitHub Pages](https://github.com/MARETU01/CashGap/actions/workflows/deploy.yml) 手动触发。Vite 使用相对路径，同时支持 Pages 的 `/CashGap/` 子目录和 Docker 的根路径。

**Docker**

使用已发布的镜像运行演示，然后打开 <http://localhost:6127/>。

```sh
docker run --rm -p 6127:6127 maretu01/cashgap:latest
```

也可以从源码构建并运行本地镜像。

```sh
docker build -t cashgap:local .
docker run --rm -p 6127:6127 cashgap:local
```

发布镜像前，在 [Actions Secrets](https://github.com/MARETU01/CashGap/settings/secrets/actions) 中将 `DOCKERHUB_TOKEN` 设为 Docker Hub 用户 `maretu01` 对 `maretu01/cashgap` 具有 [Repo Read & Write 权限的令牌](https://docs.docker.com/security/access-tokens/reference/)。

将提交推送到 `main` 后，为该提交创建并推送新的版本标签（格式为 `vX.Y.Z`）。GitHub Actions 会验证镜像，向 Docker Hub 发布 Linux amd64 和 arm64 镜像，并添加版本标签和 `sha-<commit>` 标签。只有最新稳定版会更新 `latest`。

</details>
