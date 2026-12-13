# LLM 代理部署

> 面向运维。代理本身的环境变量与行为见 `server/llm-proxy/README.md`。

## 推荐形态：与游戏同域

把代理挂在托管游戏的同一个域名下（例如 `https://argonmeow.online/qucuo-proxy/`）。托管版页面请求同源地址，浏览器不发预检，也不涉及 CORS；GitHub Pages 版等其他来源跨域访问时，由代理按 `LLM_PROXY_ALLOWED_ORIGINS` 放行。

## 一、起服务（systemd 示例）

把仓库里的 `server/llm-proxy/` 目录放到服务器上（下例为 `/opt/qucuo-llm-proxy/`），写入 `/etc/systemd/system/qucuo-llm-proxy.service`：

    [Unit]
    Description=qucuo LLM proxy
    After=network-online.target

    [Service]
    Type=simple
    ExecStart=/usr/bin/node /opt/qucuo-llm-proxy/server.mjs
    Environment=LLM_PROXY_HOST=127.0.0.1
    Environment=LLM_PROXY_PORT=8790
    Environment=LLM_PROXY_MOUNT=/qucuo-proxy/
    Environment=LLM_PROXY_TRUST_PROXY=1
    Restart=on-failure
    DynamicUser=yes
    NoNewPrivileges=yes
    ProtectSystem=strict
    ProtectHome=yes
    PrivateTmp=yes

    [Install]
    WantedBy=multi-user.target

然后 `systemctl daemon-reload && systemctl enable --now qucuo-llm-proxy`，用 `curl http://127.0.0.1:8790/qucuo-proxy/healthz` 确认返回 `{"ok":true}`。服务只监听本机，所以可以打开 `LLM_PROXY_TRUST_PROXY`，让限流按真实客户端地址计数。

## 二、配反向代理

要点有三条：转发路径与 `LLM_PROXY_MOUNT` 一致；关闭响应缓冲，否则 SSE 流式会整段憋住；保留原始 Host 头并追加 `X-Forwarded-For`。

Caddy：

    handle /qucuo-proxy/* {
        reverse_proxy 127.0.0.1:8790 {
            flush_interval -1
        }
    }

Nginx：

    location /qucuo-proxy/ {
        proxy_pass http://127.0.0.1:8790;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_buffering off;
        proxy_request_buffering off;
        proxy_read_timeout 300s;
        proxy_send_timeout 300s;
        client_max_body_size 20m;
    }

如果域名前面还有一层 CDN（如 Cloudflare），`X-Forwarded-For` 最右一段会是 CDN 节点地址，需要在反向代理里改用 CDN 提供的真实客户端头填 `X-Forwarded-For`，否则限流会把同一节点后的玩家算成一个人。

## 三、让托管版默认用它

在托管站的 `argon-config.json`（部署脚本写、不进仓库）里设置：

    "defaultCorsProxy": "https://<托管域名>/qucuo-proxy/?url="

线上网页由 `src/infra/proxyUrl.js` 自动使用部署默认代理，旧配置中代理为空也能生效；没有部署配置时使用内置 argonmeow 代理。设置页没有 CORS 配置项。同源目标直接请求；玩家自己的模型服务（回环与局域网地址）在线上页直连并声明目标地址空间，本地运行（localhost 页）时交给同源 `/api/proxy` 代发，从不交给托管代理。本地开发、file、Electron/WebView 与 Vitest 不启用内置线上代理。现有 `/cors-proxy/` 服务的运维镜像和回滚步骤见 `server/llm-proxy/argonmeow/README.md`。

## 验证

    curl -s -o /dev/null -w "%{http_code}\n" -X OPTIONS \
      -H "Origin: https://feihu-lgtm.github.io" "https://<托管域名>/qucuo-proxy/?url=x"

应返回 `204`。随后在游戏设置里填写渠道密钥，点「检测可用模型」应能拉到模型列表，无需填写代理地址。
