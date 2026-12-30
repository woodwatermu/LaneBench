# GameBench 的 Google Compute Engine 发布

`node start.mjs` 继续启动本地版。云端使用 Ubuntu、Node.js 22、systemd 和 Caddy。两个 Node 监听器只绑定到回环地址。主域名提供大厅与中路练习，`arc.` 子域名提供浮空炮手练习。入口为 `/bench/`。

## 发布路径

1. 向 `main` 发起 PR 会运行归档复算、单元测试和五款游戏的内置接口测试。测试使用临时端口，不依赖付费模型。
2. 合入 `main` 后，GitHub Actions 会重新验证合并提交。通过后，单独的 production 作业使用 `gcp-production` 环境发起 SSH 请求。生产环境只允许 `main` 分支。Actions 页面可以手动重跑当前主分支。
3. 云主机仅接受 `release <40 位提交号>`。安装脚本在下载前和切换前核对 GitHub 上的最新主分支，使用低权限账号拉取公开仓库。已有版本会复用。服务账号没有修改发布目录的权限。
4. `/opt/gamebench/current` 以符号链接切换版本。主服务、版本号、大厅和炮战任一内部检查失败时恢复上一版。对外 HTTPS 检查失败会将流水线标记为失败，检查 DNS、证书和代理后可重跑。发布重启时进行中的对局可能中断，浏览器已保存的回放不受影响。

## 配置与维护

- 先为主域名及其 `arc.` 子域名配置 DNS。将 `Caddyfile.tmpl` 中的 `BENCH_HOST` 替换为主域名，检查配置后加载。只对外开放 HTTPS、证书签发所需的 HTTP 和受控的 SSH。代理核对 Origin，重写上游 Host，覆盖来源地址，去除 Cookie。
- 管理员在主机安装 `gamebench.service`，并在 `/etc/gamebench/service.env` 填写 `GAMEBENCH_PUBLIC_ORIGIN`（HTTPS，无尾斜杠）及 `GAMEBENCH_PUBLIC_IP`（IPv4）。服务使用 `gamebench` 运行，代码拉取使用 `gamebench-fetch`，两者均不需要交互式登录。
- `gamebench-ship` 仅保留受限公钥。用 `restrict,command="/usr/local/libexec/gamebench-gate"` 固定入口。由管理员将 `gate.sh` 和 `release.sh` 安装为 root 所有的 `/usr/local/libexec/gamebench-gate` 和 `/usr/local/sbin/gamebench-release`。sudoers 仅允许该账号无参数执行后者。工作流无法替换这两个脚本或系统配置。若变更运维模板，需要管理员在主机同步。
- 环境变量 `GCP_DEPLOY_HOST` 和 `GAMEBENCH_ORIGIN` 保存主机地址和 HTTPS 站点地址。环境机密 `GCP_DEPLOY_SSH_KEY`、`GCP_DEPLOY_KNOWN_HOSTS` 分别保存专用部署私钥和经独立核验的主机公钥记录。不要使用个人管理密钥。
- 使用 `systemctl status gamebench` 和 `journalctl -u gamebench` 排查故障。手动回退时，由管理员把 `current` 指向已验证的旧版本并重新启动服务，然后核对 `/healthz` 返回的 revision。
- 运行 `node deploy/smoke.mjs` 验证本机托管模式。加上站点的 HTTPS origin 和可选的预期提交号，可检查实际部署。测试使用内置示例，包含十席对局，不需要任何用户凭证。

## 大厅加载与构建

线上大厅在服务启动时生成，首份 HTML 内含五款游戏链接、公开战绩和示范回放。桌面首屏按 1 倍像素密度统计，HTML、启动模块和完整样式表的 gzip 大小加上图片由 CI 限制在 245 KiB 内。首份 HTML 只包含大厅必要的样式，Brotli 预压缩后需小于 13 KiB。完整样式并行预加载，原尺寸封面仍用于大图。浏览器按需加载回放和游戏模块。本地 `node start.mjs` 仍然无需安装前端工具。

构建机与现有虚拟机均使用 Linux x86-64。首次配置时在已审核的仓库目录中运行以下命令。下载脚本校验固定版本的 SHA-512，不会运行 npm 安装钩子。打包和拉取使用同一个低权限账号。主机上的工具仅由管理员更新。

```sh
tmp=$(mktemp -d)
bash deploy/get-esbuild.sh "$tmp/esbuild"
sudo install -o root -g root -m 0755 "$tmp/esbuild" /usr/local/libexec/gamebench-esbuild
sudo install -o root -g root -m 0755 deploy/bundle.sh /usr/local/libexec/gamebench-bundle
sudo install -o root -g root -m 0755 deploy/release.sh /usr/local/sbin/gamebench-release
rm "$tmp/esbuild"
rmdir "$tmp"
```

可以在干净的检出目录执行 `bash deploy/bundle.sh /absolute/path/to/esbuild "$PWD"` 和 `node --test deploy/lobby.test.mjs` 检验产物。构建脚本要求 esbuild 0.25.10，目标目录 `deploy/.client` 必须尚不存在。每个版本的静态资源使用独立路径，旧标签页在发布后仍能读取留存版本的模块。

Service Worker 仅对 `/bench/` 无参数导航复用公共 HTML。缓存 60 秒后在后台检查更新，超过 5 分钟必须重新请求。带参数的页面与对局 API 使用 `no-store`。浏览器不支持该功能时可直接访问。最近对局在当前标签页只记编号顺序，原始回放仍在本地 IndexedDB 中。

## 接口边界

云端仅转发到默认 443 端口、可解析到公网 IPv4 的 HTTPS 域名。TLS 建连时会检查 DNS 结果，阻止内网、回环、链路本地、保留地址及本站地址。服务不跟随重定向，内置接口直接在进程内执行。每个来源每分钟最多创建 12 场对局。填写的密钥会经过云端服务再发送到所选模型提供方。需要使用本机、局域网、非标准端口或直连 IP 时，请运行本地版。
