# Oyama Journal · Cloudflare 部署手册

目标：[kborrt/journal-mahiro-uk](https://github.com/kborrt/journal-mahiro-uk) 的 `main` 分支 → Workers + Static Assets + D1 → `https://journal.kborrt.shop`。无需 Docker、Pages 或 R2。

> 首次发布前，先创建 D1 并填写真实 UUID。仓库内的 `REPLACE_WITH_D1_DATABASE_ID` 只是占位符。已有同名资源时先确认归属及用途，避免覆盖其他应用。以下步骤由你在自己的账号执行。

## 1. 准备账号和终端

1. 登录 [Cloudflare 控制台](https://dash.cloudflare.com/)，确认 `kborrt.shop` 已在目标账号激活。检查 `journal` 子域是否已有 DNS 记录或其他 Worker 占用；有冲突时先确认旧服务迁移安排。无需手动添加指向服务器的 A 记录。
2. 安装 Git 和最新版 Node.js 22 LTS（含 npm）。在 Windows 的项目文件夹打开终端。已有本地仓库时直接进入仓库根目录；新电脑先执行：

```sh
git clone https://github.com/kborrt/journal-mahiro-uk.git
cd journal-mahiro-uk
```

```sh
git switch main
git pull --ff-only
node -v
npm ci
npx wrangler login
npx wrangler whoami
```

浏览器完成登录，核对目标账户。若有多个账号，按 Wrangler 提示选择域名所在账号。后续命令均在同一目录执行，出错先停止。

## 2. 创建并绑定 D1

在控制台进入 **Storage & databases → D1 SQL Database → Create Database**（界面名称可能略有不同），名称填 `kborrt-journal`。创建后在数据库概览复制 **Database ID**，不是 Account ID、Zone ID 或 API Token。已有同名 Journal 数据库时直接打开核对，先备份。

编辑根目录 [wrangler.jsonc](wrangler.jsonc)，只将 `REPLACE_WITH_D1_DATABASE_ID` 替换成复制的 UUID，保留双引号。检查：

| 项目 | 值 |
|---|---|
| Worker 名称 `name` | `kborrt-journal` |
| `binding` | `DB`，区分大小写 |
| `database_name` | `kborrt-journal` |
| `database_id` | D1 控制台分配的真实 UUID |
| `migrations_dir` | `migrations` |
| `routes` | `journal.kborrt.shop`，`custom_domain: true` |

数据库 ID 是资源标识。不要把 API Token、密码或管理员密钥提交到 Git。Wrangler 配置中的字符串不会自动从同名环境变量取值。

## 3. 构建、迁移与首次部署

先检查测试和打包结果：

```sh
npm test
npm run build
npx wrangler deploy --dry-run
```

预演只检查打包，不代表线上权限验证成功。接下来核对数据库名与 UUID 后，执行远程迁移：

```sh
npx wrangler d1 migrations list kborrt-journal --remote
npx wrangler d1 migrations apply kborrt-journal --remote
npx wrangler d1 migrations list kborrt-journal --remote
```

首次空库应执行 `0001` 至 `0007` 共 7 份迁移，最后应无待执行项。可在 D1 的 Console 执行 `SELECT name FROM sqlite_master WHERE type='table' ORDER BY name;`，确认包含 `users`、`sessions`、`vaults` 和 `passkeys` 等 11 张业务表，另有系统及迁移记录表。请勿再逐个手动导入 SQL。

确认无误后，保存配置到 GitHub，并首次发布（若已启用自动部署，推送即触发构建，跳过最后一条命令）：

```sh
git diff -- wrangler.jsonc
git add wrangler.jsonc
git commit -m "Bind Journal to my Cloudflare D1 database"
git push origin main
npx wrangler deploy
```

发布会创建或更新 `kborrt-journal`，并尝试配置自定义域名及 HTTPS。若提示接管已有记录，先核对该记录用途。当前同时开启 `workers.dev`，两个地址均可能对外开放。仅供个人使用时，建议上线前规划 Cloudflare Access，并关闭或同样保护备用入口及预览地址。

## 4. 连接 GitHub 自动部署

打开 **Workers & Pages → kborrt-journal → Settings → Builds**，选择连接 Git 仓库，授权 Cloudflare 访问该 Fork。若界面提供导入仓库入口，确认连接到同名 Worker，避免创建重复项目。

| 配置 | 填写值 |
|---|---|
| Repository | `kborrt/journal-mahiro-uk` |
| Production branch | `main` |
| Root directory | 仓库根目录（默认） |
| Build command | `npm run build` |
| Deploy command | `npx wrangler deploy` |
| 构建环境变量 | `NODE_VERSION=22`、`CI=true`（触发预览图和站点地图生成） |
| 非生产分支 | 初次建议关闭，预览配置未绑定生产 D1 |

保存后手动触发一次构建，查看构建日志和部署版本是否对应 GitHub 最新提交。自动部署命令只负责发布，后续新增迁移应先审阅、备份，并在发布依赖新表的代码之前单独执行。必要时暂时关闭自动部署。

## 5. 上线验收

- 在 Worker 的 **Settings → Bindings** 核对 `DB` 指向自己的 D1，检查 `RL_AUTH`、`RL_SYNC` 绑定及部署日志。管理员和 Telegram 均可暂时留空；如启用，在运行时 Secrets 配置 `ADMIN_USERNAME`、`ADMIN_KEY_HASH`（非明文密码）或 `TELEGRAM_SECRET`。
- 在 **Domains & Routes** 检查域名与证书状态。访问 [首页](https://journal.kborrt.shop/)、[站点地图](https://journal.kborrt.shop/sitemap.xml) 和 [WebAuthn 声明](https://journal.kborrt.shop/.well-known/webauthn)，确认地址为 `journal.kborrt.shop`。
- 使用测试账户注册、退出、重新登录；记录一条测试日记，在另一浏览器使用同一正式域名验证同步。妥善保存恢复密钥。不同域名的浏览器存储与通行密钥彼此独立，旧站数据应先导出再迁移。
- 查看 Workers 的 Metrics 和日志，确认没有持续的 CPU 超限、数据库错误或 5xx。免费额度以控制台为准。

## 6. 排错与回退

| 现象 | 处理 |
|---|---|
| 找不到 D1 或 UUID 无效 | 核对 `whoami`、数据库 ID、配置是否已推送到 `main` |
| `no such table` | 核对线上 DB 绑定及 `migrations list --remote`，对正确数据库执行未完成迁移 |
| 首页正常但账户不可用 | 检查是否打开预览分支、是否绑定 `DB`，再看 Worker 日志 |
| 域名冲突或证书等待中 | 确认 Zone 已激活、记录归属及证书状态，避免误删已有 DNS |
| 构建失败 | 查看首条错误，核对 Node 版本、锁文件、构建根目录和 Cloudflare 构建权限 |

升级前通过 D1 导出并加密保存到仓库外。例如在本机项目根目录执行 `npx wrangler d1 export kborrt-journal --remote --output=../kborrt-journal-backup.sql`，每次使用不同文件名。代码故障可在 Worker 的 Deployments 回滚兼容版本；数据库需另行通过 D1 Time Travel 或备份恢复。仅留在浏览器的日记请另做应用内导出。

参考：[D1 迁移](https://developers.cloudflare.com/d1/reference/migrations/) · [Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/) · [自定义域名](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/)
