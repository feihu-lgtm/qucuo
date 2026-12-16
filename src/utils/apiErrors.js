// 错误分类：把五花八门的原始错误翻成玩家看得懂的话 + 给出处理建议。
// 返回 { kind, icon, title, detail, hint, line }：line 是主栏给玩家的一句话，
// detail 一律先脱敏，只进卷宗与全流程日志，不进主栏。

// 脱敏：上游报错常把密钥、密钥别名、截断的密钥残片原样带回来
// （如 LiteLLM 的「Budget has been exceeded! Key=qucuo-admin (sk-...)」），
// 主栏、存档、卷宗、复制、调试包都只能见到脱敏后的文本。
export function redactSecrets(value, apiKey = "") {
  let text = String(value ?? "");
  if (apiKey && apiKey.length >= 6) text = text.split(apiKey).join("[REDACTED]");
  return text
    .replace(/\bBearer\s+[^\s,;"')]+/gi, "Bearer [REDACTED]")
    .replace(/(authorization\s*[:=]\s*)[^\s,;"')]+/gi, "$1[REDACTED]")
    .replace(/(x-api-key\s*[:=]\s*)[^\s,;"')]+/gi, "$1[REDACTED]")
    .replace(/([?&](?:key|api[_-]?key|token|access_token)=)[^&\s]*/gi, "$1[REDACTED]")
    .replace(/\b((?:api[_-]?)?key(?:[_-]?(?:alias|name|id))?\s*[:=]\s*)[^\s,;"')]+/gi, "$1[REDACTED]")
    .replace(/\bsk-[A-Za-z0-9._*\-]*/g, "[REDACTED]")
    .replace(/\b(?:ya29\.[A-Za-z0-9._-]+|AIza[0-9A-Za-z_-]{20,})/g, "[REDACTED]");
}

const redactErrorValue = redactSecrets;

// 额度类措辞：不管状态码是 422、400 还是 429，只要上游说的是预算/余额/额度用尽，就是额度用尽。
const QUOTA_TEXT = /budget|exceeded|insufficient|balance|billing|quota|余额|额度|欠费/i;
const RATE_TEXT = /per.?minute|per.?second|rate.?limit|retry.?after|too many requests|每分钟|稍后/i;

// 主栏一句话：江湖口吻，只说原因类别，不带任何技术细节。
const PLAYER_LINE = {
  quota: "天机不畅（接口额度已尽）",
  auth: "天机不畅（接口密钥无效）",
  localAuth: "天机暂阻（模型服务未放行）",
  endpoint: "天机不畅（接口地址或模型名有误）",
  parameter: "天机不畅（请求参数被拒）",
  request: "天机不畅（请求被接口拒绝）",
  timeout: "天机暂阻（接口超时）",
  network: "天机暂阻（连不上接口）",
  rateLimit: "天机暂阻（请求太密）",
  server: "天机暂阻（对方服务出错）",
  unparsable: "天机不清（返回内容无法解析）",
  empty: "天机不清（接口没有返回内容）",
  format: "天机不清（返回格式异常）",
  unknown: "天机不畅",
};

export function playerLineFor(kind) {
  return PLAYER_LINE[kind] || PLAYER_LINE.unknown;
}

// 代理自身的拒绝（server/llm-proxy 回 x-qucuo-proxy: 1 + code，传输层记在 err.proxyCode）：
// 与厂商报错分开说——代理拒了 403 时不该叫玩家去查 Key。
const PROXY_FORMAT_ERROR = {
  kind: "request", title: "CORS 代理地址格式不对", fix: "代理地址应以 ?url= 结尾",
  hint: "请联系站点维护者检查代理地址，地址应形如 https://<域名>/qucuo-proxy/?url= ，以 ?url= 结尾。", retryable: false,
};
const PROXY_ERRORS = {
  host_not_allowed: {
    kind: "endpoint", title: "代理不放行这个接口地址", fix: "换接口地址，或联系站点维护者",
    hint: "当前 CORS 代理只转发常见厂商的接口地址。请检查接口地址，或联系站点维护者把这个地址加进允许列表。", retryable: false,
  },
  https_only: {
    kind: "endpoint", title: "代理只转发 https 地址", fix: "接口地址改成 https 开头",
    hint: "把设置里的接口地址改成 https:// 开头；本机或局域网里的 http 服务，请在本地运行游戏后直连。", retryable: false,
  },
  private_address: {
    kind: "endpoint", title: "代理拒绝转发内网地址", fix: "内网服务请本地运行后直连",
    hint: "这个接口地址解析到了内网或本机，托管代理不会转发。本机或局域网里的服务，请在本地运行游戏后直连。", retryable: false,
  },
  origin_not_allowed: {
    kind: "request", title: "代理不接受来自本页面的请求", fix: "请站点维护者放行本网址",
    hint: "这个 CORS 代理只服务指定的网站。请联系站点维护者把当前网址加入允许来源。", retryable: false,
  },
  rate_limited: {
    kind: "rateLimit", title: "代理限流", fix: "稍后重试",
    hint: "经代理的请求太密被限流，稍等一会儿再试。", retryable: true,
  },
  body_too_large: {
    kind: "parameter", title: "请求超过代理的大小上限", fix: "调小保留轮数或上下文",
    hint: "这次请求的上下文太长，超出了代理允许的大小。在设置里调小保留轮数或上下文长度，或请代理运维调高上限。", retryable: false,
  },
  upstream_timeout: {
    kind: "timeout", title: "代理等接口超时", fix: "稍后重试",
    hint: "代理迟迟等不到厂商回应。可稍等重试，或换个更快的模型。", retryable: true,
  },
  upstream_failed: {
    kind: "network", title: "代理连不上接口", fix: "稍后重试，或检查接口地址",
    hint: "代理到厂商之间的网络出了问题。稍后重试；反复出现请检查接口地址是否正确。", retryable: true,
  },
  missing_url: PROXY_FORMAT_ERROR,
  bad_url: PROXY_FORMAT_ERROR,
  bad_request: PROXY_FORMAT_ERROR,
  method_not_allowed: PROXY_FORMAT_ERROR,
};

export function proxyErrorInfo(err) {
  const code = err?.proxyCode;
  return code && Object.prototype.hasOwnProperty.call(PROXY_ERRORS, code) ? PROXY_ERRORS[code] : null;
}

function redactRequestUrl(value, apiKey) {
  if (!value) return "";
  try {
    const url = new URL(value);
    for (const key of ["key", "api_key", "apikey", "token", "access_token"]) {
      if (url.searchParams.has(key)) url.searchParams.set(key, "[REDACTED]");
    }
    return redactErrorValue(url.toString(), apiKey);
  } catch {
    return redactErrorValue(value, apiKey);
  }
}

// 上游（Google AI Studio 等）原话认得出的报错：给针对性的处理办法，不落到笼统的「密钥有误」「参数被拒」。
// 走 Gemini 网页执行端的公益站渠道最常见；只按报错原话匹配，不看是哪个站。原文照旧保留在 detail 里。
const KNOWN_UPSTREAM_ERRORS = [
  { re: /must be verified|verify-account/i, kind: "auth", title: "Google 账号需要验证",
    hint: "打开 aistudio.google.com/verify-account，用支持谷歌服务的手机扫码完成验证；验证后彻底关掉浏览器，再重新打开 AI Studio 页面。",
    fix: "去 aistudio.google.com/verify-account 扫码验证" },
  { re: /user location is not supported|region not supported|location is not supported/i, kind: "request", title: "所在地区不被支持",
    hint: "代理节点被识别成不支持的地区。换到美国、日本、新加坡等节点（不要香港、澳门、俄罗斯）后再试。",
    fix: "换非港澳俄的代理节点" },
  { re: /caller does not have permission/i, kind: "auth", title: "账号没有这个模型的权限",
    hint: "确认账号档位能用这个模型（免费账号用不了部分高阶型号），并完成 Google 年龄验证；都没问题再换个代理节点。",
    fix: "核对账号档位与年龄验证" },
  { re: /budget 0 is invalid|only works in thinking mode/i, kind: "parameter", title: "这个模型不能关闭思考",
    hint: "到设置里把思考档改成低、中或高。",
    fix: "思考档改成低、中或高" },
  { re: /bootstrap_timeout|resign_no_page_send/i, kind: "server", title: "执行端页面没有就绪",
    hint: "多半前面出过账号验证一类的问题：先处理好它，再彻底关闭浏览器、重新打开 AI Studio 页面（单纯刷新没用），并确认页面浮窗显示已连接。",
    fix: "处理好前置报错后重开浏览器" },
  { re: /prepayment credits are depleted/i, kind: "rateLimit", title: "代理节点被风控",
    hint: "这不是额度用完，多半是代理节点用的人太多被限制了。换一个代理地区再试。",
    fix: "换一个代理地区" },
  { re: /exceeded your current quota|usage limit for this model/i, kind: "quota", title: "今天这个模型的额度用完了",
    hint: "次数或 Token 任一用完都会这样。Google 账号额度在太平洋时间零点重置（北京时间下午四点左右）；可以先换同账号的其他模型。",
    fix: "等额度重置，或换同账号的其他模型" },
  { re: /PROHIBITED_CONTENT|拒绝当前输入/i, kind: "request", title: "内容被上游审查拦下",
    hint: "原样重试通常没用。换个说法，或调整这一回合的内容再试。",
    fix: "换个说法再试" },
  { re: /requests ending with a model turn are not supported/i, kind: "parameter", title: "接口不接受以模型发言结尾的请求",
    hint: "这是曲措组装请求的问题，不是你的设置。请把这条报错原文发给作者。",
    fix: "把报错原文发给作者" },
];

function knownUpstreamError(err, msg) {
  const text = `${msg} ${err?.vendorMessage || ""}`;
  return KNOWN_UPSTREAM_ERRORS.find((entry) => entry.re.test(text)) || null;
}

function connectionError(err, apiKey) {
  const msg = redactErrorValue(err?.message || err, apiKey);
  const status = Number(err?.httpStatus) || Number(msg.match(/\bHTTP\s+(\d{3})\b/i)?.[1]);
  const requestUrl = redactRequestUrl(err?.requestUrl, apiKey);
  const result = (code, cause, fix, kind) => ({ code, cause, fix, kind });
  if (err?.code === "headers") return result("请求头", "请求头含不支持的字符", "检查密钥字符，或联系站点维护者", "parameter");
  const proxy = proxyErrorInfo(err);
  if (proxy) return result("代理", proxy.title, proxy.fix, proxy.kind);
  const known = !err?.localTarget && knownUpstreamError(err, msg);
  if (known) return result(status ? String(status) : "上游", known.title, known.fix, known.kind);
  if (err?.localTarget) {
    const who = err.localTarget === "local" ? "局域网模型服务" : "本机模型服务";
    if (status === 401 || status === 403) return result(String(status), `${who}没有放行`, "按下方说明核对设置或密钥", "localAuth");
    if (err?.code === "network" || err instanceof TypeError || /Failed to fetch|NetworkError|ERR_/i.test(msg)) {
      const fix = pageInfo().localPage ? "确认服务开着，并核对地址和端口" : "确认服务开着，并允许网页来连";
      return result("网络", `没连上${who}`, fix, "network");
    }
  }
  if (err?.code === "html" || /网页而不是数据|text\/html|<!DOCTYPE|<html/i.test(msg)) {
    return result("HTML", "地址填成了网页", "检查接口地址", "endpoint");
  }
  if (status === 400) {
    const vendorMessage = redactErrorValue(err?.vendorMessage || msg, apiKey).slice(0, 80);
    return result("400", `参数被拒${vendorMessage ? `：${vendorMessage}` : ""}`, "检查模型名和请求参数", "parameter");
  }
  if (status === 401 || status === 403) return result(String(status), "Key 无效或没权限", "检查 API Key 与账号权限", "auth");
  if (status === 404) return result("404", "地址或模型名不对", `检查请求地址：${requestUrl || "确认接口地址和模型名"}`, "endpoint");
  if (status === 429) return result("429", "限流或余额不足", "稍后重试或检查账户额度", "quota");
  if (status >= 500 && status <= 599) return result(String(status), "厂商服务出错，稍后再试", "稍后重试", "server");
  if (err?.code === "timeout" || /超过|timeout|timed out/i.test(msg)) {
    const seconds = msg.match(/(?:超过|after)\s*(\d+)/i)?.[1] || "?";
    return result("超时", `${seconds}秒没响应`, "检查网络或延长超时设置", "timeout");
  }
  if (err?.code === "empty") return result("空响应", "接口没返回任何内容", "检查中转站和模型名", "empty");
  if (err?.code === "network" || err instanceof TypeError || /Failed to fetch|NetworkError|ERR_/i.test(msg)) {
    return result("网络", "网络或浏览器被拦", "检查网络和接口地址，或稍后重试", "network");
  }
  return result("错误", msg.slice(0, 80) || "请求失败", "检查网络和接口配置", "unknown");
}

// 页面是不是本地运行（localhost 页）：那时请求由同源 /api/proxy 代发，没有跨域和本地网络权限这两道关。
// 口径与 infra/proxyUrl.js 的 isLocalDevHost 一致：127.0.0.1、::1 页是直连，照样有跨域这一关。
function pageInfo() {
  const loc = typeof window !== "undefined" ? window.location : null;
  const origin = loc?.origin && loc.origin !== "null" ? loc.origin : "";
  return { origin, localPage: String(loc?.hostname || "").toLowerCase() === "localhost" };
}

// 目标是玩家自己的模型服务（本机或局域网，传输层记在 err.localTarget）时的说明：
// 这类失败和服务商账号无关，要么服务没开，要么浏览器或服务本身还没放行这个网页。
// magpie 的拒绝原话自带去处，认出来就照它的设置页说。
function localNotice(err, code, vendor, n) {
  const { origin, localPage } = pageInfo();
  const who = err.localTarget === "local" ? "局域网里那台机器上的模型服务" : "你电脑上的模型服务";
  const site = origin || "这个网页的网址";
  // 同一步里按软件分行，靠说明卡步骤的 white-space: pre-line 换行。
  const allowSite = [
    `在模型服务的设置里允许 ${site} 来连（按你用的软件选一项）：`,
    `· magpie：在「设置 › 网络与共享 › 网页」里加上 ${site}`,
    "· LM Studio：打开服务器设置里的 CORS 开关",
    `· Ollama：把环境变量 OLLAMA_ORIGINS 设为 ${site} 后重启 Ollama（Windows 在系统环境变量里添加；Mac 在终端执行 launchctl setenv OLLAMA_ORIGINS "${site}"）`,
  ].join("\n");
  if (/doesn.?t answer the web page/i.test(vendor)) {
    return n("magpie 还没允许这个网页连它",
      "请求已经送到了 magpie。为了安全，它只回应自己名单里的网页，把这个网页加进去就好。",
      [`打开 magpie，在「设置 › 网络与共享 › 网页」里加上 ${site}`,
        "在 magpie 的「网关」页新建一把网关密钥，填到上面的 API Key（网页连接必须使用网关密钥，不能留空或随便填）",
        "回到这里重试（再点一次「自动检测」或「连接测试」）"]);
  }
  // 原话里「gateway key: …」会被传输层的密钥脱敏截掉一截，只认 magpie 与 gateway 两个词。
  if (/magpie/i.test(vendor) && /gateway/i.test(vendor)) {
    return n("magpie 还需要一把网关密钥",
      "这个网页已经在 magpie 的名单里了，只差一把它认的网关密钥。",
      ["在 magpie 的「网关」页新建一把网关密钥", "把它填到上面的 API Key，再回到这里重试"]);
  }
  if (code === "401" || code === "403") {
    return n(`${who}没有放行这次请求（${code}）`,
      `请求已经送到了${who}，是它那边没有放行。这和服务商账号没有关系，多半是它还没允许网页来连，或者要用它自己的一把密钥。`,
      [!localPage && allowSite, "如果它设了访问密钥，把那把密钥填到上面的 API Key", vendor && "下面附着它的原话，可以照着找对应的设置"]);
  }
  if (code === "网络") {
    if (localPage) {
      return n(`没有连上${who}`,
        "请求没有得到回应，多半是模型服务还没开，或者上面填的地址、端口和它不一样。",
        ["先确认模型服务正开着", "核对上面的地址和端口，和模型服务里显示的一致"]);
    }
    return n(`这个网页还没能连上${who}`,
      `网页去连${who}，要先过两道关：浏览器的本地网络许可，和模型服务自己的允许。有一道没过，网页就收不到它的回应。`,
      ["先确认模型服务正开着，上面填的地址和端口也和它一致",
        "点「自动检测」或「连接测试」时，浏览器可能会问要不要允许访问本地网络，请选允许；以前点过拒绝的话，请在浏览器的网站权限设置里（Chrome / Edge 可点地址栏左侧图标）改回允许",
        allowSite,
        "有些本地小工具不支持网页直接连接，遇到这种情况，可以换一个支持网页连接的工具（如 magpie、LM Studio 或 Ollama）"]);
  }
  return null;
}

// 设置页检测 / 测试失败时的完整说明：在 connectionError 的一行摘要之外，补上「为什么」和「怎么办」。
// opts.provider：{ label, corsProxyRequired, id, planKeyHint, thinking }，用来给跨域、限流这类与厂商有关的情形补一句针对性的话；
// opts.proxied：这次请求是否经过了 CORS 代理。文字只说事实与操作，不替玩家猜处境。
export function failureNotice(err, { apiKey = "", provider = null, proxied = false } = {}) {
  const c = connectionError(err, apiKey);
  const msg = redactErrorValue(err?.message || err, apiKey);
  const vendor = redactErrorValue(err?.vendorMessage || "", apiKey).replace(/\s+/g, " ").trim().slice(0, 200);
  const status = Number(err?.httpStatus) || Number(msg.match(/\bHTTP\s+(\d{3})\b/i)?.[1]) || null;
  const name = provider?.label || "服务商";
  const n = (title, why, steps) => ({ code: c.code, kind: c.kind, title, why, steps: steps.filter(Boolean), vendor });
  const proxy = proxyErrorInfo(err);
  // 代理说明的 hint 已含处理办法，不再另列步骤，免得同一句话说两遍
  if (proxy) return n(proxy.title, proxy.hint, []);
  if (err?.localTarget) {
    const local = localNotice(err, c.code, vendor, n);
    if (local) return local;
  }
  switch (c.code) {
    case "请求头":
      return n("请求还没发出：请求头里有浏览器不认的字符",
        "浏览器只允许请求头用英文字符。密钥里混进全角字符、中文标点或换行，请求就会在发出前被拦下。",
        ["重新复制密钥，确认首尾没有空格或换行", "密钥确认无误仍然失败，请把这条提示反馈给作者"]);
    case "HTML":
      return n("地址指向了一张网页，不是接口",
        "接口本该回数据，这里却回了网页。多半是只填了网站首页，或填成了中转站的管理后台。",
        ["填完整的接口地址，通常以 /v1 或 /v1/chat/completions 结尾", "用中转站时，以它文档里写的 API 地址为准"]);
    case "400":
      // 原话点到思考档（如智谱 1210「始终思考、请使用 low/high/max」）时，「设为关闭」恰好是反着的建议：
      // 曲措已按它允许的档位自动重试过，仍失败就是这个模型另有要求。
      if (/think|思考|reasoning/i.test(vendor)) {
        return n("接口收到了请求，但不认其中的思考参数",
          `${name}的原话：「${vendor}」`,
          [(provider?.id === "zhipu" || provider?.thinking === "zhipu")
            ? "这个模型对思考档位有自己的要求，曲措已按它允许的档位自动重试；仍然失败请换一个模型"
            : "这个模型对思考档位有自己的要求，到「生成参数」换一档思考档位再试，或换一个模型",
          "核对模型名，或点「自动检测」从列表里挑"]);
      }
      return n("接口收到了请求，但不认其中的参数",
        vendor ? `${name}的原话：「${vendor}」` : "常见原因是模型名拼错，或这个模型不支持当前的输出上限、思考档位。",
        ["核对模型名，或点「自动检测」从列表里挑", "把「篇幅与超时」里的输出上限调小，或换一档思考档位再试"]);
    case "401":
      return n("密钥被拒（401）",
        "接口不认这把密钥：可能抄错了、多了空格、已经过期，或密钥与所选服务商不是同一家。",
        [`到${name}后台重新复制密钥`, "确认上面选中的服务商就是这把密钥的出处",
          provider?.planKeyHint && `套餐要用套餐专属的密钥：${provider.planKeyHint}；同一家的按量 Key 不通用，套餐过期后 Key 也会失效`]);
    case "403":
      return n("没有权限（403）",
        "密钥本身有效，但账号没开通这个模型或这项服务，也可能是所在地区受限。",
        [`到${name}后台确认已开通该模型`, "换一个账号下确定能用的模型再试",
          provider?.planKeyHint && `套餐要用套餐专属的密钥（${provider.planKeyHint}），且模型名要与套餐清单逐字一致`]);
    case "404":
      return n("地址或模型名对不上（404）",
        err?.requestUrl ? `请求发到了 ${redactRequestUrl(err.requestUrl, apiKey)}，对方说找不到。` : "对方说找不到这个地址或这个模型。",
        ["核对接口地址，看是否多写或少写了一段路径", "核对模型名，或点「自动检测」从列表里挑"]);
    case "429": {
      const exhausted = QUOTA_TEXT.test(msg) && !RATE_TEXT.test(msg);
      if (exhausted) {
        return n("额度用尽（429）", "账户余额或免费额度已经用完，重试也不会好转。",
          [`到${name}后台充值或提额`, "或换一个还有额度的账号"]);
      }
      const openrouter = provider?.id === "openrouter";
      return n("请求太密，被限流（429）",
        openrouter ? "OpenRouter 的免费模型每分钟限 20 次、每天限 50 次，一回合可能用掉两三次。" : "短时间里请求太多，对方暂时拒收。",
        ["稍等一分钟再试", openrouter && "当天额度用完要等次日；充值满 10 美元后每天可用 1000 次"]);
    }
    case "超时": {
      const seconds = msg.match(/(?:超过|after)\s*(\d+)/i)?.[1];
      return n(seconds ? `等了 ${seconds} 秒没有回音` : "等了很久没有回音",
        "网络慢、模型正忙，或地址能连上却迟迟不回话。",
        ["稍后再试", "在「篇幅与超时」里把接口超时调长", "换一个更快的模型或服务商"]);
    }
    case "空响应":
      return n("接口回了话，但内容是空的",
        "多见于中转站故障，或模型名被中转站识别错了。",
        ["换一个模型名再试", "换一个中转站，或直连服务商"]);
    case "网络":
      if (proxied) {
        return n("没连上：经代理也没有接通",
          "请求交给了 CORS 代理，但代理没有回应，或代理到服务商之间断了。",
          ["检查网络后重试", "核对「接口地址」里填的代理地址，或清空代理改为直连"]);
      }
      return n("没连上接口",
        provider?.corsProxyRequired
          ? `${name}不允许网页直接访问（跨域限制），浏览器在半路就把请求拦下了。`
          : "网络断开、地址写错，或这家服务商不允许网页直接访问（跨域限制）。",
        ["检查网络和接口地址",
          provider?.corsProxyRequired ? "在「接口地址」里填写 CORS 代理后再试" : "别的网站都能打开时，可在「接口地址」里填写 CORS 代理再试"]);
    default:
      if (status >= 500) {
        return n(`对方服务出错（${status}）`, "问题出在服务商那边，不是你的设置。",
          ["过几分钟再试", "长时间不恢复，可换一个模型或服务商"]);
      }
      return n("请求失败", msg.slice(0, 120) || "没有拿到更具体的原因。",
        ["检查网络与接口配置后重试", "仍然不行，请把这条提示反馈给作者"]);
  }
}

export function httpStatusOf(err) {
  const msg = String(err?.message || err || "");
  const status = Number(err?.httpStatus) || Number(err?.status) || Number(msg.match(/\bHTTP\s+(\d{3})\b/i)?.[1]);
  return status >= 100 && status <= 599 ? status : null;
}

function httpError(status, msg) {
  const out = (kind, icon, title, hint, retryable) => ({ kind, icon, title, detail: msg, hint, retryable });
  if (status === 400) return out("parameter", "🧾", "请求参数被拒（HTTP 400）", "接口不认这次的请求参数。检查设置里的模型名、最大输出长度等参数是否被该接口支持。", false);
  if (status === 401 || status === 403) return out("auth", "🔑", `密钥/鉴权有误（HTTP ${status}）`, "到设置里核对 API 密钥是否填对、有没有多余空格、是否过期，以及账号有没有这个模型的权限。", false);
  if (status === 404) return out("endpoint", "🧭", "接口地址或模型名不对（HTTP 404）", "接口找不到这个地址或模型。检查设置里的接口地址是否完整、类型是否选对，模型名是否拼写正确。", false);
  if (status === 408) return out("timeout", "⏱", "接口超时（HTTP 408）", "网络慢或模型太忙。可稍等重试，或在设置里换个更快的模型/中转站。", true);
  if (status === 429) {
    const exhausted = /insufficient|billing|balance|余额|欠费/i.test(msg)
      || (/quota|额度/i.test(msg) && !/per.?minute|per.?second|rate|retry|每分钟|稍后/i.test(msg));
    if (exhausted) return out("quota", "💳", "余额/额度不足（HTTP 429）", "账户余额或额度用完了，重试也不会好。去服务商充值/提额，或在设置里换个账号。", false);
    return out("rateLimit", "⏳", "接口限流（HTTP 429）", "请求太密被限流。已按接口要求等待并自动重试过；仍失败就稍等一会儿再试。", true);
  }
  if (status >= 500) return out("server", "🛠", `服务端出错（HTTP ${status}）`, "对方服务器临时故障或过载，稍后重试。", true);
  if (status >= 400) return out("request", "🚫", `请求被接口拒绝（HTTP ${status}）`, "检查设置里的接口地址、模型名和请求参数。", false);
  return null;
}

// retryable=false 的错误（地址/模型名/密钥/参数/额度）原样重发也不会好，不自动重试。
function classifyRaw(err, options = {}) {
  const msg = redactSecrets(err?.message || err || "", options.apiKey);
  const code = err?.code;
  const has = (...ks) => ks.some(k => msg.includes(k));
  if (options.connection) {
    const connection = connectionError(err, options.apiKey);
    return { kind: connection.kind, connection };
  }

  const timeout = { kind: "timeout", icon: "⏱", title: "接口超时", detail: msg, hint: "网络慢或模型太忙。可稍等重试，或在设置里换个更快的模型/中转站。", retryable: true };
  if (code === "timeout") return timeout;
  if (code === "headers") return { kind: "parameter", icon: "⚙", title: "请求头格式不合法", detail: msg, hint: "请求尚未发出。检查密钥是否含全角字符；若密钥无误，请联系站点维护者检查应用请求头。", retryable: false };
  // 代理自身的拒绝先于额度/状态码判断：代理回的 403/429 不是厂商的鉴权或额度问题。
  const proxy = proxyErrorInfo(err);
  if (proxy) return { kind: proxy.kind, icon: "🧱", title: proxy.title, detail: msg, hint: proxy.hint, retryable: proxy.retryable };
  const status = httpStatusOf(err);
  const known = !err?.localTarget && knownUpstreamError(err, msg);
  if (known) {
    const icons = { auth: "🔑", request: "🚫", parameter: "🧾", server: "🛠", rateLimit: "⏳", quota: "💳" };
    return { kind: known.kind, icon: icons[known.kind] || "⚠", title: status ? `${known.title}（HTTP ${status}）` : known.title, detail: msg, hint: known.hint, retryable: false, line: `天机不畅（${known.title}）` };
  }
  // 499：中转端等太久或请求被取消，和「请求本身不对」不是一回事，可以重试。
  if (status === 499) {
    return { kind: "timeout", icon: "⏱", title: "中转端等待超时或请求被取消（HTTP 499）", detail: msg, hint: "保持流式输出开着再试。若中转靠网页执行端转发，确认那个页面开着后台保活、浮窗显示已连接；回合很长时可改选型号名带「假流式」的版本。", retryable: true };
  }
  if (err?.localTarget) {
    const who = err.localTarget === "local" ? "局域网里的模型服务" : "你电脑上的模型服务";
    if (status === 401 || status === 403) {
      return { kind: "localAuth", icon: "🔑", title: `${who}没有放行（HTTP ${status}）`, detail: msg, hint: `请求已经送到了${who}，是它没有放行，和服务商账号无关。到设置里点一次「自动检测」或「连接测试」，会看到该改哪个设置。`, retryable: false };
    }
    if (code === "network" || has("Failed to fetch", "NetworkError", "网络请求失败", "ERR_")) {
      const hint = pageInfo().localPage
        ? "先确认模型服务正开着，再到设置里核对接口地址和端口，点一次「自动检测」或「连接测试」。"
        : "先确认模型服务正开着，再到设置里点一次「自动检测」或「连接测试」，按提示允许浏览器访问本地网络，并在模型服务里允许这个网页来连。";
      return { kind: "network", icon: "🔌", title: `连不上${who}`, detail: msg, hint, retryable: true };
    }
  }
  if (status && status >= 400 && status < 500 && status !== 401 && status !== 403 && QUOTA_TEXT.test(msg) && !RATE_TEXT.test(msg)) {
    return { kind: "quota", icon: "💳", title: `接口额度已尽（HTTP ${status}）`, detail: msg, hint: "账户余额或预算用完了，重试也不会好。去服务商充值/提额，或在设置里换个账号。", retryable: false };
  }
  if ((code === "html" || has("网页而不是数据", "<!DOCTYPE", "<html")) && !(status >= 500)) {
    return { kind: "endpoint", icon: "🧭", title: "接口地址可能填错", detail: msg, hint: "接口返回的是网页不是数据。检查设置里的接口地址是否完整、类型是否选对。", retryable: false };
  }
  const byStatus = status && httpError(status, msg);
  if (byStatus) return byStatus;
  if (has("超过", "timeout", "timed out")) return timeout;
  if (code === "unparsable") {
    return { kind: "unparsable", icon: "🧭", title: "接口返回内容无法解析", detail: msg, hint: "接口返回的不是标准数据。多为中转站临时故障；反复出现请检查设置里的接口地址是否完整、类型是否选对。", retryable: true };
  }
  if (code === "empty") {
    return { kind: "empty", icon: "∅", title: "接口返回空响应", detail: msg, hint: "连上了接口，但它没返回任何内容。多为中转站故障；反复出现请换中转站，或检查模型名是否被该接口支持。", retryable: true };
  }
  if (code === "network" || has("Failed to fetch", "NetworkError", "网络请求失败", "ERR_")) {
    return { kind: "network", icon: "🔌", title: "连不上接口", detail: msg, hint: "网络断开、接口不可达，或该厂商不允许浏览器直连。检查网络；若用中转站，确认地址能访问、没被墙；反复失败可稍后重试，或联系站点维护者检查连接。", retryable: true };
  }
  if (has("invalid api key", "authentication", "unauthorized", "密钥", "api key")) {
    return { kind: "auth", icon: "🔑", title: "密钥/鉴权有误", detail: msg, hint: "到设置里核对 API 密钥是否填对、有没有多余空格、是否过期。", retryable: false };
  }
  if (has("rate limit", "Too Many Requests")) {
    return { kind: "rateLimit", icon: "⏳", title: "接口限流", detail: msg, hint: "请求太密被限流。稍等一会儿再试。", retryable: true };
  }
  if (has("quota", "insufficient", "余额", "额度", "billing", "exceeded")) {
    return { kind: "quota", icon: "💳", title: "额度/限流", detail: msg, hint: "触发限流或余额不足。等一会儿再试，或去服务商充值/提额。", retryable: false };
  }
  if (has("无法解析", "HTML")) {
    return { kind: "endpoint", icon: "🧭", title: "接口地址可能填错", detail: msg, hint: "接口返回的不是数据。检查设置里的接口地址是否完整、类型是否选对。", retryable: false };
  }
  if (has("JSON", "parse", "Unexpected token", "解析", "格式", "format is invalid")) {
    return { kind: "format", icon: "📦", title: "返回格式异常", detail: msg, hint: "模型没按要求返回结构化数据。重试一次；常发生可换模型或调低输出长度。", retryable: true };
  }
  if (has("overloaded", "server error", "服务")) {
    return { kind: "server", icon: "🛠", title: "服务端出错", detail: msg, hint: "对方服务器临时故障或过载，稍后重试。", retryable: true };
  }
  return { kind: "unknown", icon: "⚠", title: "出错了", detail: msg, hint: "可重试一次；反复出现请把这条错误发给作者。", retryable: true };
}

export function classifyError(err, options = {}) {
  const result = classifyRaw(err, options);
  return result.connection ? result : { ...result, line: result.line || playerLineFor(result.kind) };
}

// 给主栏的报错：只有一句玩家能看懂的话，加上分类与是否可重试；脱敏后的详情另交卷宗。
export function presentError(err, options = {}) {
  const ec = classifyError(err, options);
  return { kind: ec.kind, line: ec.line, retryable: ec.retryable !== false, title: ec.title, detail: ec.detail, hint: ec.hint };
}

export function isRetryableError(err) {
  return classifyError(err).retryable !== false;
}
