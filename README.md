# CashGap

**English** · [简体中文](./README.zh-CN.md) · [Live demo](https://maretu01.github.io/CashGap/)

CashGap helps small studios decide whether they can cover expenses while waiting for a client’s final payment. Enter the cash outlay and payment terms for two potential orders, then compare weekly balances across five options — no new orders, only A, only B, both orders, or B before A.

## Run the demo

**Offline** — If you received `CashGap-Offline.html`, double-click it to open it in Chrome or Edge. The file starts in English and runs on its own without internet access, Node.js, or a local server. Only the GitHub link needs a connection.

**Online** — Open the [live demo](https://maretu01.github.io/CashGap/) and select **English** in the header.

**From source** — Install Node.js 26 and run these commands in the folder containing `package.json`.

```sh
npm ci
npm run dev
```

Open <http://localhost:6127/>. Use the language button in the header to switch between English and Chinese.

To generate the standalone file from source, run `npm ci` once, then `npm run build:offline`. You can copy `offline/CashGap-Offline.html` to another computer by itself.

## Try the sample

1. Select **Load sample** and open **Cash assumptions**. Check that cash on hand is ¥22,000 and the safety floor is ¥7,000, then close the panel.
2. Review **Only A**. Cash falls ¥200 below the safety floor in week 9, reaches a low of −¥3,000 in week 15, and recovers to ¥22,200 when the final payment arrives in week 16.
3. Under **Order A payment terms**, check two independent options. Keeping the current payment term requires at least 40% upfront. Keeping the current prepayment allows a payment term of up to 49 days.
4. Change **Payment term** for Order A from 98 to 49 days. The result should change to **Feasible**. Expand **Compare more options** to review all five options and export the results as JSON.

**Data and AI disclosure**

The demo uses simulated data. Users enter cash outlays, and all calculations run in the browser. The results are for demonstration purposes only. The team used OpenAI Codex to help write and verify the demo code.

<details>
<summary>How the forecast works</summary>

- Prepayments arrive in the start week. Cash outlays are spread over the order duration to the nearest cent. The final payment arrives in the completion week plus `ceil(payment term in days / 7)` weeks. An option is feasible if every week ends at or above the safety floor.
- All five options share an 8–20 week forecast. Order cash flows, receivables, and the first charge for each expense determine the initial forecast length. Recurring expenses count within that period. Final payments after week 20 are excluded. The conservative scenario delays each receivable by one week.
- For **B before A**, the forecast checks each schedule through the end of the initial forecast or the last cash flow, whichever comes later. It skips schedules with an outlay or final payment for A after week 20. If a feasible schedule needs more weeks, the forecast extends for all five options.

</details>

<details>
<summary>Development, GitHub Pages, and Docker</summary>

CashGap uses React 19, Vite 8, Canvas, and Lucide. It was tested with Node.js 26.14.0 and npm 12.2.3. Run `npm test` to check the forecast rules and `npm run build` to generate `dist/`. Stop the development server before running `npm run preview` on the same port.

**GitHub Pages**

Set Source to GitHub Actions in the [Pages settings](https://github.com/MARETU01/CashGap/settings/pages). No additional secrets are required. Each push to `main` installs dependencies, runs tests, builds the app, and publishes `dist/`. You can also run [Deploy to GitHub Pages](https://github.com/MARETU01/CashGap/actions/workflows/deploy.yml) manually. Vite uses relative paths so the app works under `/CashGap/` on Pages and at the root in Docker.

**Docker**

Run the published image and open <http://localhost:6127/>.

```sh
docker run --rm -p 6127:6127 maretu01/cashgap:latest
```

To build and run a local image from source, use the following commands.

```sh
docker build -t cashgap:local .
docker run --rm -p 6127:6127 cashgap:local
```

Before publishing, set `DOCKERHUB_TOKEN` in [Actions Secrets](https://github.com/MARETU01/CashGap/settings/secrets/actions) to a Docker Hub token for `maretu01` with [Repo Read & Write access](https://docs.docker.com/security/access-tokens/reference/) to `maretu01/cashgap`.

After pushing the commit to `main`, create and push a new version tag in the form `vX.Y.Z`. GitHub Actions verifies the image and publishes Linux amd64 and arm64 builds to Docker Hub with the version tag and `sha-<commit>`. Only the newest stable release updates `latest`.

</details>
