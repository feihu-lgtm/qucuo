# server/llm-proxy（LLM 请求透传代理）

浏览器版曲措让玩家自带 Key 直连模型厂商；部分厂商（智谱、英伟达 NIM 等）不放行浏览器跨域请求，记忆向量与精排接口也常不放行。本服务把请求原样转给厂商、给响应补上 CORS 头，玩家的 Key 只在请求头里过路，不存储、不记录。

只用 Node 内置模块，Node.js ≥ 20，无需 `npm install`。部署只需要本目录三个文件：`server.mjs`、`proxyCore.mjs`、`allowedHosts.json`。部署示例见 `docs/LLM代理部署.md`。

## 启动

    node server/llm-proxy/server.mjs

默认监听 `127.0.0.1:8790`，挂载在 `/qucuo-proxy/`。客户端代理地址填 `https://<域名>/qucuo-proxy/?url=`，与设置面板现有的前缀格式一致。`GET /qucuo-proxy/healthz` 返回 `{"ok":true}` 供探活。

## 环境变量

| 变量 | 缺省 | 说明 |
| --- | --- | --- |
| `LLM_PROXY_HOST` | `127.0.0.1` | 监听地址。放在反向代理后面时保持本机地址。 |
| `LLM_PROXY_PORT` | `8790` | 监听端口。 |
| `LLM_PROXY_MOUNT` | `/qucuo-proxy/` | 挂载路径，须与反向代理的转发路径一致。 |
| `LLM_PROXY_ALLOWED_ORIGINS` | `https://argonmeow.online,https://feihu-lgtm.github.io` | 允许跨域使用的来源，逗号分隔，支持 `http://localhost:*` 写法。同源请求始终放行。 |
| `LLM_PROXY_EXTRA_HOSTS` | 空 | 在允许主机列表之外追加的主机，逗号分隔，支持 `*.example.com`。玩家常用的中转站加在这里。 |
| `LLM_PROXY_ALLOW_ANY_HTTPS` | 关 | 设为 `1` 放行任意 https 主机。私网拦截始终开启，解析到内网、回环、链路本地、云元数据等地址的目标一律拒绝，连接用的就是校验过的地址。 |
| `LLM_PROXY_TRUST_PROXY` | 关 | 设为 `1` 时按 `X-Forwarded-For` 最右一段识别客户端。只在服务只监听本机、前面有 Caddy/Nginx 时打开，否则所有玩家共用一个限流桶。 |
| `LLM_PROXY_RATE_LIMIT` | `120` | 每个客户端每分钟请求上限，`0` 关闭限流。 |
| `LLM_PROXY_MAX_BODY_BYTES` | `20971520` | 请求体上限（字节）。 |
| `LLM_PROXY_HEADERS_TIMEOUT_MS` | `300000` | 等上游首字节的上限。非流式长输出可能几分钟才回首字节。 |
| `LLM_PROXY_IDLE_TIMEOUT_MS` | `300000` | 流式期间两块之间的最长间隔。 |
| `LLM_PROXY_QUIET` | 关 | 设为 `1` 关闭访问日志。 |

## 行为要点

允许主机列表 `allowedHosts.json` 由 `node scripts/buildLlmProxyHosts.mjs` 从 `src/infra/providers.js` 生成，改了厂商要重新生成，CI 会比对。只转发白名单请求头，不转发 cookie；响应去掉 `set-cookie` 和上游自带的 CORS 头，暴露 `retry-after`。代理自己拒绝或失败时返回 `{ error, code }` 并带 `x-qucuo-proxy: 1`，客户端据此区分代理报错与厂商报错。日志每行只有时间、方法、目标主机、状态码、耗时、字节数和错误码，不含路径、查询串、请求头与请求体。

vite dev 与 vite preview 的 `/api/proxy` 用的是同一份 `proxyCore.mjs`，只是口径放宽为任意目标、允许 http 与本机地址、不限流。
