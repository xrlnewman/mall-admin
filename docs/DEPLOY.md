# Mall Admin 生产部署指南

面向运维同学。

---

## 一、域名规划建议

后台是给内部员工 / 商户用的，**强烈建议独立子域名 + IP 白名单**，与 C 端分开：

### 方案 A：独立子域名（推荐）

```
admin.example.com       → mall-admin 后台（本项目）
m.example.com           → mall-h5 C 端
api.example.com         → mall-system 后端
```

### 方案 B：主域 + 路径

```
example.com/admin       → mall-admin
```

要 Vue Router 改 `base: '/admin/'`、Vite 改 `base: '/admin/'`，且静态资源也要带 `/admin/` 前缀。比较麻烦。

> 本文按方案 A 写。

---

## 二、构建产物

```bash
cd mall-admin

# 1. 配置生产环境变量
cat > .env.production <<EOF
VITE_API_BASE=https://api.example.com
EOF

# 2. 构建
npm ci
npm run build       # 产物在 dist/

# 3. 检查产物
du -sh dist/        # 一般 3~6 MB（含 ECharts、xlsx、Element Plus）
ls dist/            # index.html / assets/
```

### 上传到服务器

```bash
rsync -avz --delete dist/ root@8.137.188.251:/www/wwwroot/mall-admin/

# 或打包上传
tar -czf mall-admin-v0.4.0.tar.gz -C dist .
scp mall-admin-v0.4.0.tar.gz root@8.137.188.251:/tmp/
ssh root@8.137.188.251 "
  rm -rf /www/wwwroot/mall-admin/* && \
  tar -xzf /tmp/mall-admin-v0.4.0.tar.gz -C /www/wwwroot/mall-admin && \
  chown -R www:www /www/wwwroot/mall-admin
"
```

---

## 三、Nginx 站点配置

宝塔 → 网站 → 添加站点 → `admin.example.com` → 根目录 `/www/wwwroot/mall-admin` → 不选 PHP。

```nginx
server {
    listen 80;
    listen 443 ssl http2;
    server_name admin.example.com;

    root /www/wwwroot/mall-admin;
    index index.html;
    charset utf-8;

    # ====== SSL ======
    ssl_certificate     /www/server/panel/vhost/cert/admin.example.com/fullchain.pem;
    ssl_certificate_key /www/server/panel/vhost/cert/admin.example.com/privkey.pem;
    ssl_protocols       TLSv1.2 TLSv1.3;
    ssl_ciphers         HIGH:!aNULL:!MD5;

    if ($scheme = http) { return 301 https://$server_name$request_uri; }

    # ====== 安全头 ======
    add_header Strict-Transport-Security "max-age=15552000; includeSubDomains" always;
    add_header X-Content-Type-Options    "nosniff" always;
    add_header X-Frame-Options           "DENY"   always;   # 后台不允许被嵌
    add_header Referrer-Policy           "strict-origin-when-cross-origin" always;
    add_header Content-Security-Policy   "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; connect-src 'self' https://api.example.com wss://api.example.com" always;

    # ====== IP 白名单（强烈建议）======
    # 取消下面注释，只允许公司办公网段访问
    # allow 203.0.113.0/24;        # 公司 IP 段
    # allow 198.51.100.42;         # 老板家
    # deny  all;

    # ====== Gzip ======
    gzip on;
    gzip_vary on;
    gzip_min_length 1024;
    gzip_types text/plain text/css application/javascript application/json image/svg+xml;

    # ====== 缓存策略 ======

    # 带 hash 静态资源 —— 长缓存
    location /assets/ {
        expires 1y;
        access_log off;
        add_header Cache-Control "public, immutable, max-age=31536000";
    }

    # 字体 / 图片 / SVG
    location ~* \.(?:ico|gif|jpe?g|png|webp|svg|woff2?|ttf|eot)$ {
        expires 7d;
        access_log off;
        add_header Cache-Control "public, max-age=604800";
    }

    # index.html 不缓存（关键）
    location = /index.html {
        add_header Cache-Control "no-store, no-cache, must-revalidate";
        expires off;
    }

    # ====== 反代后端 API ======
    location /api/ {
        proxy_pass         https://api.example.com/api/;
        proxy_http_version 1.1;
        proxy_set_header   Host              api.example.com;
        proxy_set_header   X-Real-IP         $remote_addr;
        proxy_set_header   X-Forwarded-For   $proxy_add_x_forwarded_for;
        proxy_set_header   X-Forwarded-Proto $scheme;
        proxy_read_timeout 120s;
        client_max_body_size 100M;   # 商户传商品视频用
    }

    # ====== 反代 Reverb（如后台也要实时通知）======
    location /app/ {
        proxy_pass         https://api.example.com/app/;
        proxy_http_version 1.1;
        proxy_set_header   Upgrade           $http_upgrade;
        proxy_set_header   Connection        "upgrade";
        proxy_set_header   Host              api.example.com;
        proxy_set_header   X-Real-IP         $remote_addr;
        proxy_set_header   X-Forwarded-For   $proxy_add_x_forwarded_for;
        proxy_read_timeout 86400s;
        proxy_send_timeout 86400s;
    }

    # ====== Vue Router history 模式 ======
    location / {
        try_files $uri $uri/ /index.html;
    }

    error_log  /www/wwwlogs/mall-admin.error.log;
    access_log /www/wwwlogs/mall-admin.access.log;
}
```

改完测试：

```bash
nginx -t && nginx -s reload
```

---

## 四、HTTPS 证书

```bash
certbot certonly --webroot \
  -w /www/wwwroot/mall-admin \
  -d admin.example.com \
  --email ops@example.com --agree-tos -n
```

或宝塔 → 网站 → SSL → Let's Encrypt 一键。

---

## 五、角色守卫说明

mall-admin 双角色（平台 / 商户）安全靠**前后双向校验**：

### 前端校验（防误操作）

1. **路由守卫**：`router.beforeEach` 检查 `meta.role` 与当前 `user.role` 是否匹配
2. **菜单过滤**：`stores/menu.js` 按 role 过滤可见菜单
3. **API 自动前缀**：`utils/request.js` 根据 role 自动加 `/admin/*` 或 `/merchant/*`，**role 为空直接拒绝请求**

### 后端校验（真正生效的防线）

后端 `routes/api.php` 用 `role:platform-admin` 中间件锁路由，前端绕过去也没用。

### 部署后必须验证

- [ ] 用平台账号登录 → URL 手改成 `/merchant/products` → 应被踢回 404 或 Login
- [ ] 用商户账号登录 → URL 手改成 `/platform/withdrawals` → 应被踢回
- [ ] 用浏览器 DevTools 改 localStorage 里的 role 字段 → 接口请求应被后端拒（401 / 403）

---

## 六、安全建议

### 1. IP 白名单（强烈建议）

后台不需要给公网所有人访问，限制到公司办公网 + 商户固定 IP：

```nginx
allow 203.0.113.0/24;        # 公司 IP 段
allow 198.51.100.42;         # 老板家
allow 198.51.100.43;         # 备用
deny  all;
```

商户多且 IP 不固定时，可以折中：用 VPN，或用阿里云 CDN 的「频次限制」+ 「访问 IP 黑名单」。

### 2. 强制 2FA

平台管理员账号**必须**开 2FA（mall-system 已实现 `pragmarx/google2fa`），登录时除了密码还要扫码出验证码。商户账号建议开。

操作流程：
- 用户登录后 → 个人中心 → 启用 2FA → 扫码绑定 Authenticator
- 关键操作（提现打款、删除商户、改系统配置）二次校验 2FA

### 3. 默认密码改掉

**第一件事改 admin123**：

```
平台账号：platform-admin / admin123      ← 改！
商户演示：demo-merchant / admin123        ← 演示账号生产直接禁用
```

### 4. CSP 严格内容安全策略

上面 Nginx 已配 CSP，不允许加载第三方 JS / 图片域名外的内容。如果上 CDN 或加埋点要修改。

### 5. 防 iframe 嵌套

`X-Frame-Options: DENY` 已设，防钓鱼把后台嵌到别的页面里。

### 6. 限制登录尝试

后端已限：登录失败 5 次锁 30 分钟。Nginx 层可以再加：

```nginx
limit_req_zone $binary_remote_addr zone=login:10m rate=5r/m;
location = /api/admin/login {
    limit_req zone=login burst=5 nodelay;
    proxy_pass ...
}
```

### 7. 后台访问日志审计

所有写操作走 mall-system 的 `AuditLog` 中间件自动记录（保留 90 天）：
- 操作人 / 时间 / IP / UA / 路径 / 请求体 / 响应码
- 后台可查（系统管理 → 操作日志）

### 8. 敏感数据脱敏

mall-admin 已做：
- 系统配置的密钥字段显示 `******`
- 用户手机号 / 身份证显示 `138****1234`
- 银行卡显示 `**** **** **** 1234`

### 9. 浏览器端 token 存储

- token 存 `sessionStorage`（关浏览器即失效），不是 `localStorage`
- 没用 cookie 所以不存在 CSRF 风险
- XSS 防御靠 Element Plus 内置 + 不用 `v-html`

---

## 七、发版流程

```bash
# 本地
cd mall-admin
git pull
npm ci
npm run build

# 上传
rsync -avz --delete dist/ root@8.137.188.251:/www/wwwroot/mall-admin/
ssh root@8.137.188.251 "chown -R www:www /www/wwwroot/mall-admin"
```

因为 `index.html` 不缓存 + `assets/` 带 hash 长缓存，部署是原子的。

---

## 八、回滚

```bash
ssh root@8.137.188.251 "
  ls -lt /www/release/mall-admin-*.tar.gz | head -5
"
ssh root@8.137.188.251 "
  rm -rf /www/wwwroot/mall-admin/* && \
  tar -xzf /www/release/mall-admin-v0.3.0.tar.gz -C /www/wwwroot/mall-admin && \
  chown -R www:www /www/wwwroot/mall-admin
"
```

---

## 九、上线检查清单

- [ ] `.env.production` 里 `VITE_API_BASE` 是 HTTPS 后端域名
- [ ] `npm run build` 跑过且 `dist/` 完整
- [ ] Nginx `try_files` 指向 `index.html`
- [ ] HTTPS 证书有效且自动续期
- [ ] `index.html` 不缓存 + `assets/` 长缓存
- [ ] `/api` 反代到后端 OK
- [ ] `/app/` WebSocket 反代 OK（如需后台实时通知）
- [ ] **IP 白名单已配**（生产强烈建议）
- [ ] **默认密码 admin123 改了**
- [ ] **演示账号 demo-merchant 已禁用**
- [ ] 平台管理员账号已开 2FA
- [ ] CSP / HSTS / X-Frame-Options 安全头都返回
- [ ] 浏览器登录冒烟：
  - [ ] 平台账号登录 → 仪表盘 ECharts 渲染正常
  - [ ] 平台账号 URL 改 `/merchant/*` 被拒
  - [ ] 商户账号登录 → 商品管理能看到 SKU 矩阵
  - [ ] 商户账号 URL 改 `/platform/*` 被拒
  - [ ] OSS 直传：商户传一张商品图能成功
  - [ ] 批量发货：下载 Excel 模板 + 上传回来能解析
  - [ ] 系统配置 → 测试短信发送通了

---

## 十、故障排查

| 现象 | 原因 |
|---|---|
| 刷新 404 | Nginx 没配 `try_files`，加 `try_files $uri $uri/ /index.html` |
| 发了新版用户还是老的 | `index.html` 被缓存了，看响应头 |
| 平台账号点商户菜单进得去 | 后端权限没拦住，**严重**，立刻查 mall-system `RoleGate` 中间件 |
| 接口跨域报 CORS | 走的是直连而不是反代，检查 `VITE_API_BASE` 是不是改成 `/api`（相对路径走反代）或后端 CORS 开了 admin.example.com |
| ECharts 图不显示 | 切页面后没 `dispose()`，老实例还在；F12 看 console 有没有 component not registered（按需没 use） |
| 上传商品图超时 | Nginx `client_max_body_size` 不够；后端 OSS 配置没填 |
| 表格列对齐错位 | Element Plus 2.9 cellClassName 回调里 column.align 是 'is-center' 不是 'center'（这个坑踩了好几次） |
| Excel 导入解析空 | xlsx 0.18 解析 BOM 头有时丢，确认源文件是不是 .xlsx 而不是 .xls |

---

## 十一、监控

- Sentry 接前端：`main.js` 装 `@sentry/vue` 并初始化（DSN 与 mall-system 同项目不同 project）
- 阿里云 ARMS 前端监控（白屏率 / JS 错误 / 接口耗时）可考虑接入
- UptimeRobot 拨测 `https://admin.example.com/` 5 分钟一次

---

部署完按上面清单走一遍，全过就行。
