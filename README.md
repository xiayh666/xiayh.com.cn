# Xiayh 的个人网站

这是 Xiayh 的个人网站

## 发布网站

向 main 推送会构建 linux/amd64 镜像并发布到 GHCR。PR 只构建。两个镜像使用同一个 Git 提交 SHA。未设置 DEPLOY_HOST 时跳过服务器部署。

### 一次性配置

1. 在服务器原项目根目录执行 pwd，确认 .env 和 data 在该目录。部署用户需要能直接执行 docker compose、bash 和 curl。确认 uname -m 为 x86_64，且 docker compose ls 中原项目名为 xiayhcomcn。
2. 在可信电脑上用 ssh-keygen -t ed25519 -f ./site-deploy 生成专用密钥，留空口令。请在仓库外执行。将 site-deploy.pub 追加到服务器部署用户的 ~/.ssh/authorized_keys。
3. 在 GitHub 仓库 Settings → Secrets and variables → Actions 中设置以下值。用服务器控制台的 ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub 核对主机指纹后再保存。

| 类型 | 名称 | 内容 |
| --- | --- | --- |
| Secret | DEPLOY_KEY | site-deploy 完整私钥 |
| Secret | DEPLOY_KNOWN_HOSTS | ssh-keyscan -t ed25519 -p 22 主机名 的已核验输出，端口按实际修改 |
| Variable | DEPLOY_USER | xiayh |
| Variable | DEPLOY_PATH | 原项目根目录绝对路径 |
| Variable | DEPLOY_PORT | SSH 端口，默认 22 |
| Variable | DEPLOY_HOST | GitHub runner 能访问的服务器地址 |

在 Actions → Site → Run workflow 选择 main 首次部署。服务器临时使用只读任务令牌拉取镜像，部署完成即清理登录凭据。无需 git pull。部署会等待两个容器健康并检查 8081 端口的 /api/health。失败时在服务器执行 docker ps -a 和 docker logs xiayhcomcn-api-1 排查。

### 手动回退

在服务器项目根目录放置 compose.production.yml，使用本机缓存的旧镜像回退。将下方 SHA 换成之前成功部署的完整提交号。数据库需单独备份和恢复。

```sh
SITE_VERSION=SHA docker compose -p xiayhcomcn -f compose.production.yml up -d --no-build --pull never --wait
```
