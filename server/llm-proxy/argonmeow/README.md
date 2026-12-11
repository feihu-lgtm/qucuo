# argonmeow 已部署代理运维镜像

本目录记录现有 `/opt/qucuo-cors-proxy/server.mjs`，由 `qucuo-cors-proxy.service` 监听 `127.0.0.1:38080`，Caddy 挂在 `/cors-proxy/`。它不是新增部署入口；不启动第二份服务、不改 Caddy 和 `/api/qucuo` 鉴权。后续若迁移到上级统一 proxyCore，另作部署变更。

修复前 SHA256：`fb9a26762346a4e1b07fd7207beaffbf829e29c298c78719f2be59edf7c54b25`。本次保留来源白名单、DNS/私网/本机公网 IP 拦截、不跟随重定向、白名单请求头、流式透传与每 IP 限流；仅补同源 GET 元数据校验、代理错误标记和响应断开取消。

## 部署与回滚

先运行 `npx vitest run src/tests/argonmeowProxy.test.js`，并用服务器 Node 对上传文件执行 `node --check`。上传到 `/tmp/qucuo-cors-server-openrouter-20261211.mjs`，再用 sudo 复制到 `/opt/qucuo-cors-proxy/server.mjs.next-openrouter-20261211`；核对原文件哈希与上述基线，备份原文件到 `/opt/qucuo-cors-proxy/server.mjs.bak-openrouter-20261211` 后，再替换 `server.mjs` 并 `sudo systemctl restart qucuo-cors-proxy.service`。

回滚：在 aliyun-uk 执行 `sudo cp /opt/qucuo-cors-proxy/server.mjs.bak-openrouter-20261211 /opt/qucuo-cors-proxy/server.mjs`，再执行 `sudo systemctl restart qucuo-cors-proxy.service`，核对 `systemctl is-active qucuo-cors-proxy.service` 与原 SHA256。只触碰该服务源码，不重载 Caddy，不变更私有通道。

验收：本站同源且无 Origin/Referer 的 GET `/models` 返回 200；外站 Origin/Referer、无来源和伪造 Host 仍拒绝；回环、私网及本机公网地址仍 403；无凭据/错误凭据的 `/api/qucuo` 仍 403。代理自身拒绝响应带 `x-qucuo-proxy: 1` 与 `code`，厂商鉴权与额度响应原样透传，不加该错误标记。
