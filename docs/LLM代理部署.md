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

注意 `src/infra/argonBootstrap.js` 只在玩家本地还没有存过 API 配置时写入这个默认值；已经存过配置的玩家要在设置里自己改代理地址。GitHub Pages 版没有 `argon-config.json`，玩家需要手动填同一个地址（Pages 的来源在缺省允许列表里）。

## 验证

    curl -s -o /dev/null -w "%{http_code}\n" -X OPTIONS \
      -H "Origin: https://feihu-lgtm.github.io" "https://<托管域名>/qucuo-proxy/?url=x"

应返回 `204`。随后在游戏设置里选智谱或英伟达、填代理地址，点「连接测试」应能拉到模型列表。
