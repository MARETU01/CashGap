# CashGap

CashGap 是给小工作室演示接单决策的中文网页。它根据当前现金、支出、应收和候选订单的付款条件，计算每周余额，并比较五种接单方案。

## 运行

使用 Node.js 26，本项目在 Node.js 26.14.0 和 npm 12.2.3 上验证。

```sh
npm ci
npm run dev
```

开发和构建预览的默认地址都是 http://localhost:6127/。运行 `npm test` 验证计算规则，运行 `npm run build` 生成 `dist/`，在构建后可用 `npm run preview` 预览。

页眉的「加载示例」会恢复完整的示例账本和订单。English / 简体中文按钮会切换界面语言，并在当前浏览器中记住选择。

## GitHub Pages

[在线演示](https://maretu01.github.io/CashGap/) · [部署记录](https://github.com/MARETU01/CashGap/actions/workflows/deploy.yml)

每次推送到 `main` 时，GitHub Actions 会使用 Node.js 26 安装依赖、运行测试并构建。全部通过后，只发布 `dist/` 目录。也可以在 Actions 中选择「Deploy to GitHub Pages」手动运行。

首次配置时，在[仓库的 Pages 设置](https://github.com/MARETU01/CashGap/settings/pages)中将 Source 设为 GitHub Actions。Pages 部署使用 GitHub 自动提供的权限，无需添加 Secret。Vite 使用相对路径，支持 GitHub Pages 的 `/CashGap/` 子目录和 Docker 的根路径。

## Docker 镜像

本地构建并运行，打开 http://localhost:6127/。

```sh
docker build -t cashgap:local .
docker run --rm -p 6127:6127 cashgap:local
```

GitHub Actions 会在推送 `v*` 版本标签时验证镜像，并将 Linux amd64 和 arm64 镜像发布到 Docker Hub 的 `maretu01/cashgap`。镜像包含版本标签和 `sha-<commit>`，只有最新稳定版更新 `latest`。

在 CashGap 的 Actions Secrets 新建仓库 Secret `DOCKERHUB_TOKEN`，值为 Docker Hub 用户 `maretu01` 的 Repo Read & Write 访问令牌。令牌对应的账号需要能推送 `maretu01/cashgap`。 [Actions Secrets](https://github.com/MARETU01/CashGap/settings/secrets/actions) · [Docker Hub 令牌权限](https://docs.docker.com/security/access-tokens/reference/)

将提交推送到 `main` 后，推送版本标签触发发布。

```sh
git tag v0.2.0
git push origin v0.2.0
```

首次发布成功后可运行 `docker run --rm -p 6127:6127 maretu01/cashgap:latest`。

## 演示流程

1. 打开「账本假设」，核对 ¥22,000 当前现金、¥7,000 安全余额、固定支出和应收。
2. 返回主界面，查看默认的「只接 A」。第 9 周首次出现 ¥200 缺口，第 15 周最低为 −¥3,000，第 16 周收到尾款后回到 ¥22,200。
3. 把 A 的尾款账期从 98 天改为 49 天，查看重算后的结论。在「对比更多方案」查看五个方案并导出 JSON，或在「A 单谈判条件」试算最低预付和最长账期。恢复默认数据后，两项阈值分别为 40% 和 49 天。

## 计算口径

- 按周累计收支。预付款在开工周到账，垫付按工期平均分到各周并保留到分，尾款落在完工周加上 `ceil(账期天数 / 7)`。每周末余额达到安全线即通过当周检查。
- 五方案共享 8–20 周窗口。订单收支、应收及每项支出的首次扣款周决定基础窗口，周期性支出在窗口内展开。错峰候选至少验算到基础窗口末周和自身最后现金事件中较晚的一周，超出 20 周的 A 尾款或垫付不参加错峰搜索。若可行错峰需要更长窗口，五方案一起延长。
- 超出 20 周的尾款不计入窗口。保守情景将应收到账推迟 1 周。谈判条件固定其他订单参数，分别试算预付比例和账期。

技术栈为 React 19、Vite 8、Canvas 和 Lucide。网页使用模拟数据，垫付金额由用户填写。计算全部在浏览器完成，仅供演示参考。

AI 工具披露：本 Demo 的代码实现与验证使用了 OpenAI Codex。
