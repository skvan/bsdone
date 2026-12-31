# 门户系统API

## 目录
1. [简介](#简介)
2. [项目结构](#项目结构)
3. [核心组件](#核心组件)
4. [架构总览](#架构总览)
5. [详细组件分析](#详细组件分析)
6. [依赖关系分析](#依赖关系分析)
7. [性能考虑](#性能考虑)
8. [故障排查指南](#故障排查指南)
9. [结论](#结论)
10. [附录](#附录)

## 简介
本文件面向门户系统的访客访问追踪、反馈收集、门户设置与租户配置等接口，提供完整的API说明、数据模型、处理流程、多租户隔离机制与权限控制要点。文档覆盖：
- 访客行为分析与访问统计（PV/UV、按小时/日/月聚合、按省份/城市）
- IP地理位置解析与预热
- 门户内容管理与前端可见配置
- 多租户门户的隔离机制与数据权限控制

## 项目结构
- API层：以 /portal 开头的对外接口（访客侧），/sys 开头的管理接口（运营/管理员侧）
- 服务层：PortalVisitService、PortalFeedbackService 等封装业务逻辑
- 实体与DTO：PortalVisitHit、PortalFeedback、PortalFeedbackSubmitDto 等
- 配置与工具：TenantProperties、PortalPublicConfigKeys、HttpClientIpUtil、CurrentUserHolder

```mermaid
graph TB
Client["客户端"] --> PortalVisitApi["PortalVisitApi<br/>/portal/visit"]
Client --> PortalFeedbackApi["PortalFeedbackApi<br/>/portal/feedback"]
Client --> PortalSettingsApi["PortalSettingsApi<br/>/portal/settings"]
Admin["管理员/运营"] --> SysPortalVisitApi["SysPortalVisitApi<br/>/sys/portal-visit"]
Admin --> PortalIpLocationAdminApi["PortalIpLocationAdminApi<br/>/sys/portal/ip-location*"]
Admin --> PortalDevtoolsReportAdminApi["PortalDevtoolsReportAdminApi<br/>/sys/portal/devtools-report"]
PortalVisitApi --> PortalVisitService["PortalVisitService"]
PortalFeedbackApi --> PortalFeedbackService["PortalFeedbackService"]
SysPortalVisitApi --> PortalVisitService
PortalIpLocationAdminApi --> Lbs["LbsIpLocationService"]
PortalSettingsApi --> SysConfig["SysConfigService"]
```

## 核心组件
- 访客访问记录：通过 Cookie portal_vid 识别访客，异步写入访问日志，支持防刷限流
- 反馈提交：验证码校验、反垃圾限流、联系人校验、追加补充与运营回复
- 门户设置：读取公开配置键集合，合并页脚版权信息，暴露开关项
- 租户检查：根据 code 查询租户是否存在并返回基本信息
- 访问统计：按天/小时/月聚合，按省份/城市维度汇总，支持日期范围与租户范围
- IP定位：单条与批量查询，客户端IP预热

## 架构总览
门户API采用分层设计：
- 控制器层负责参数校验、上下文获取、调用服务
- 服务层实现业务规则、聚合计算、权限与租户范围控制
- 仓储层负责持久化与复杂查询
- 工具与配置支撑IP提取、租户默认值、公开配置键白名单

```mermaid
sequenceDiagram
participant C as "客户端"
participant V as "PortalVisitApi"
participant S as "PortalVisitService"
participant R as "PortalVisitHitRepository"
participant T as "TenantProperties"
participant H as "CurrentUserHolder"
C->>V : POST /portal/visit/record {path, source?}
V->>V : 读取Cookie portal_vid / 生成新ID
V->>V : 防刷限流 CountAntiAbuseService.acquirePortalPv
V->>H : getTenantId()
V->>T : getDefaultId() (回退)
V->>S : recordAsync(visitorId, path, ip, tenantId, ua, source)
S->>R : save(PortalVisitHit)
R-->>S : 成功
S-->>V : 完成
V-->>C : {ok, visitorNew, recorded}
```

## 详细组件分析

### 访客访问追踪接口
- 端点：POST /portal/visit/record
- 功能：记录页面访问，生成或复用访客ID（Cookie portal_vid），异步落库，防刷限制
- 请求体：

```json
{ "path": "/team1/players/9", "source": "share" }
```

  - `path`：前端路由路径，必填；缺失或为空时直接返回 `recorded=false`
  - `source`：可选，回流来源标记；`share`=微信分享链接，`poster`=二维码海报；非法或缺失忽略并落 NULL（请求照常成功）
- 关键逻辑：
  - 路径过滤：排除 /admin/login 及包含 /admin 的路径；忽略 /404、/service-unavailable
  - 访客标识：无Cookie则生成UUID，设置HttpOnly与SameSite=Lax
  - 租户范围：优先使用当前租户ID，否则回退到默认租户
  - 异步写入：recordAsync 保存 PortalVisitHit（截断path/ua/ip；source 仅接受 share/poster，其余落 NULL）
- 响应字段：ok、visitorNew、recorded

```mermaid
flowchart TD
Start(["进入 /portal/visit/record"]) --> CheckPath["过滤路径<br/>排除 admin 与错误页"]
CheckPath --> |不记录| ReturnSkip["返回 recorded=false"]
CheckPath --> |记录| GetCookie["读取 portal_vid"]
GetCookie --> HasCookie{"存在?"}
HasCookie --> |否| GenId["生成 UUID"]
GenId --> SetCookie["设置 Cookie"]
HasCookie --> |是| AntiAbuse["防刷限流 acquirePortalPv"]
SetCookie --> AntiAbuse
AntiAbuse --> Allowed{"允许?"}
Allowed --> |否| ReturnFalse["返回 recorded=false"]
Allowed --> |是| ResolveTenant["解析租户ID"]
ResolveTenant --> AsyncSave["recordAsync 写入 PortalVisitHit"]
AsyncSave --> End(["返回 ok, visitorNew, recorded"])
```

### 用户行为埋点上报接口（2026-12-28）
- 端点：POST /portal/visit/track
- 功能：批量接收门户/会员功能的页面进入、离开与关键动作事件，写入 `portal_track_event`（不改现有 `portal_visit_hit`）
- 免登录：挂在 `/portal/visit` 前缀下（命中 guest 白名单 `/portal/visit` 与限流分支，默认 120 次/分/IP）；携带 `Authorization` 时按登录态自动关联 `user_id`
- 请求体：

```json
{ "events": [ { "type": "page_view", "sessionId": "s-abcd1234", "pageKey": "PortalHome", "featureKey": "portal_home", "channel": "portal", "pagePath": "/:tenantCode", "refPageKey": "PortalStats" },
              { "type": "page_leave", "sessionId": "s-abcd1234", "pageKey": "PortalHome", "durationMs": 12000 },
              { "type": "action", "sessionId": "s-abcd1234", "pageKey": "PortalClubhouse", "featureKey": "clubhouse", "channel": "member", "actionKey": "clubhouse.share_open" } ] }
```

  - 每批最多 20 条；字段正则/长度校验失败的单条丢弃（不报错）；`featureKey` 非法置空；`channel` 非法/缺失缺省 `portal`；`pagePath` 去 `?`/`#` 截断 256；`durationMs` 仅 `page_leave` 生效（负值→0，上限 1800000）；`props` 仅 `action` 生效（仅标量、≤12 键、字符串 ≤64、≤1024 字节）
  - 服务端覆盖：`tenant_id`（租户解析链，缺省默认租户）、`visitor_id`（`portal_vid` Cookie，缺失/非法则生成并下发）、`user_id`（`CurrentUserHolder`，不信任前端）、`event_date`/`created_at`（服务端时间）、`device_type`（UA 粗分 mobile/tablet/desktop/other）
  - 防刷：爬虫/脚本 UA 整批丢弃返回 `recorded:0`；访客级限流（`CountAntiAbuseService.acquirePortalTrack`，默认 60 秒 240 条）超限停止入库；异步批量写入（`PortalTrackWriter`）
- 响应：`Result.ok({ "recorded": n })`（n=实际入库条数；非法/限流/爬虫也返回 ok）

### 反馈收集接口
- 端点：
  - GET /portal/feedback/captcha-image：获取验证码图片
  - POST /portal/feedback/submit：提交反馈或追加补充
  - GET /portal/feedback/my-list：查看我的反馈列表
- 功能：
  - 验证码：基于租户与IP的频控，创建验证码
  - 提交：类型校验、内容长度限制、联系人格式校验、验证码消费、用户追加次数限制
  - 列表：登录用户按userId+tenantId查询；未登录用户按visitorId+tenantId查询
- 数据结构：PortalFeedbackSubmitDto（含验证码、联系方式、版本、页面路径等）

```mermaid
sequenceDiagram
participant U as "用户"
participant F as "PortalFeedbackApi"
participant A as "AuthCaptchaService"
participant C as "CountAntiAbuseService"
participant S as "PortalFeedbackService"
participant DB as "PortalFeedbackRepository"
U->>F : GET /portal/feedback/captcha-image
F->>A : createPortalFeedbackCaptcha(tenantId)
A-->>F : {captchaId, image...}
F-->>U : Result.ok
U->>F : POST /portal/feedback/submit {dto}
F->>C : acquirePortalFeedback(ip, tenantId)
C-->>F : 允许/拒绝
F->>S : submit(request, dto, visitorId)
S->>A : validateAndConsumePortalFeedbackCaptcha(...)
S->>DB : save/append
DB-->>S : 成功
S-->>F : 完成
F-->>U : Result.ok
```

### 门户设置接口
- 端点：GET /portal/settings
- 功能：
  - 读取公开配置键集合（PortalPublicConfigKeys.ALL）
  - 合并页脚HTML（footerTextPortal + copyrightPortal）
  - 输出布尔开关（publicViewCount、portalDevtoolsGuard、portalDevtoolsGuardCopyrightNotice）
- 租户范围：基于有效租户ID读取配置

### 租户配置接口
- 端点：GET /portal/tenant/check?code=xxx
- 功能：根据code查询租户是否存在且激活，返回id与name

### 微信 JSSDK 配置接口
- 端点：`GET /wechat/jssdk-config?url=<当前页面完整 URL（不含 # 片段，encodeURIComponent）>`
- 免登录（guest 白名单 `/wechat`）；幂等、无副作用；仅返回公开信息（appId 与签名），不返回任何凭证
- 访问由 guest 白名单 `/wechat` 或 `sys_api` 授权放行；若部署环境覆盖 `APP_GUEST_WHITELIST`，需保留 `/wechat` 或执行 `V20261106120000__wechat_jssdk_api_grant.sql` 迁移
- `app.wechat.allowed-hosts` 默认覆盖 `bsdone.com` 与 `www.bsdone.com`；测试环境需把 `test.bsdone.com` 加入 `WECHAT_ALLOWED_HOSTS` 与公众号 JS 接口安全域名
- 响应 data：`{ "appId": "...", "timestamp": 1710000000, "nonceStr": "16位随机串", "signature": "SHA1小写hex" }`
- 参数校验：url 非空、长度 ≤1024、协议为 http(s)、主机命中 `app.wechat.allowed-hosts`（忽略大小写）
- 失败语义：400 非法 url；503 未配置微信凭证（appId/appSecret）；502 微信侧不可用（获取 jsapi_ticket 或签名失败，统一降级，不返回 500）
- 前端对任何非成功一律静默降级（回退微信默认分享预览），不影响页面

### 访问统计接口
- 端点：
  - GET /sys/portal-visit/summary：总体统计（按天/小时/月）
  - GET /sys/portal-visit/by-province：按省份统计
  - GET /sys/portal-visit/by-province/cities：按省份下的城市统计
- 功能：
  - 日期范围解析与上限保护（最大366天）
  - 超长时间段按月聚合，单日按小时聚合
  - 唯一访客数统计
  - 管理员可跨租户查询（超级管理员）

```mermaid
flowchart TD
Req["请求 /sys/portal-visit/*"] --> Range["解析日期范围<br/>days/from/to"]
Range --> Mode{"天数>=62?"}
Mode --> |是| Monthly["按月聚合"]
Mode --> |否| DayMode{"是否单日?"}
DayMode --> |是| Hourly["按小时聚合"]
DayMode --> |否| Daily["按日聚合"]
Monthly --> UV["统计唯一访客"]
Hourly --> UV
Daily --> UV
UV --> Resp["返回系列数据与指标"]
```

### 用户行为分析接口（仅超管，2026-12-28）
- 权限：菜单种子仅绑 admin 角色，`/sys/analytics` 不入租管 API/菜单白名单；未登录/非超管请求先被 `ApiPermissionFilter` 拦截返回 HTTP 403（过滤器统一文案）；`SysAnalyticsApi` 服务层守卫兜底（未登录 `Result 401`「请先登录」、非超管 `Result 403`「仅超级管理员可查看」）；超管在过滤器直通。
- 公共参数：`from`、`to`（`yyyy-MM-dd`，两者同时提供才生效，颠倒交换，跨度上限 366 天；否则近 14 天）；`tenantId`（可选，≤0 或空 = 全部租户）；`channel`（可选：`portal` / `member`，其他值按全部处理）
- 端点：
  - GET /sys/analytics/overview：总览 KPI（pv/uv/sessions/loggedUsers/loggedUserRatio/newVisitorRatio/pagesPerSession/avgDurationMs/bounceRate）+ 按日趋势 `series`（补零）+ 用户构成 `composition`（auth 游客/登录 UV、visitorType 新/回访、device 设备分布、activeDays 活跃天数分桶、revisitRate 回访率）
  - GET /sys/analytics/pages?sort=pv|uv|duration&limit=20：页面排行（pageKey/featureKey/pagePath/pv/uv/sessions/avgDurationMs/loggedUv/loggedRatio；limit 默认 20 上限 100）
  - GET /sys/analytics/features：功能热度榜（featureKey/pv/uv/sessions/loggedUsers/actionCount/actionUsers/avgDurationMs/share）
  - GET /sys/analytics/flows：访问路径（entries 入口页 Top10、exits 退出页 Top10、transitions 页面流转 Top20、paths 典型路径 Top10）
- 实现：SysAnalyticsApi -> PortalAnalyticsService -> PortalTrackEventRepository（native SQL 聚合；口径见 `docs/superpowers/specs/用户行为埋点统计-设计-2026-12-28.md` §7）
- 另：`POST /portal/visit/track` 同步收尾（见「用户行为埋点上报接口」）

### IP地理位置解析与预热
- 管理接口：
  - GET /sys/portal/ip-location?ip=xxx：单条定位
  - POST /sys/portal/ip-location/batch：批量定位
- 预热接口：
  - POST /portal/ip-location/warm：从客户端IP触发异步预热

### 开发者工具报告（管理）
- 端点：GET /sys/portal/devtools-report/list
- 功能：分页查询开发者工具上报记录，支持关键词、IP、地区过滤

## 依赖关系分析
- 控制器依赖服务：PortalVisitApi -> PortalVisitService；PortalFeedbackApi -> PortalFeedbackService；SysPortalVisitApi -> PortalVisitService
- 服务依赖仓储与工具：PortalVisitService -> PortalVisitHitRepository、IpLocationCacheService；PortalFeedbackService -> PortalFeedbackRepository、SysUserRepository
- 租户与权限：CurrentUserHolder 提供当前用户与租户上下文；TenantProperties 提供默认租户与严格数据域策略
- IP工具：HttpClientIpUtil 统一提取与截断客户端IP

```mermaid
classDiagram
class PortalVisitApi
class PortalFeedbackApi
class PortalSettingsApi
class SysPortalVisitApi
class PortalVisitService
class PortalFeedbackService
class TenantProperties
class CurrentUserHolder
class HttpClientIpUtil
PortalVisitApi --> PortalVisitService : "调用"
PortalFeedbackApi --> PortalFeedbackService : "调用"
SysPortalVisitApi --> PortalVisitService : "调用"
PortalVisitService --> TenantProperties : "默认租户"
PortalVisitService --> CurrentUserHolder : "租户/用户上下文"
PortalFeedbackApi --> HttpClientIpUtil : "获取IP"
PortalVisitApi --> HttpClientIpUtil : "获取IP"
```

## 性能考虑
- 异步写入：访问记录使用 @Async 异步落库，降低请求延迟
- 数据截断：path、userAgent、ip 等字段进行长度截断，避免过大负载
- 聚合优化：超过62天的统计按月聚合，单日按小时聚合，减少大数据量扫描
- 缓存与预热：IP地理位置支持批量查询与客户端预热，提升热点IP解析效率
- 防刷限流：访问与反馈均有限流保护，防止滥用

[本节为通用指导，无需特定文件引用]

## 故障排查指南
- 访问未记录：
  - 检查路径是否被过滤（/admin 或错误页）
  - 确认防刷限流是否拒绝
  - 确认Cookie portal_vid 是否正确设置与携带
- 反馈提交失败：
  - 验证码是否过期或被消费
  - 联系人格式是否符合校验规则
  - 内容长度与保留标记是否合规
- 统计异常：
  - 检查日期范围是否越界（最大366天）
  - 确认租户范围是否正确（超级管理员可跨租户）
- IP定位问题：
  - 确认X-Forwarded-For是否可信
  - 批量接口是否传入合法IP列表

## 结论
门户系统API围绕访客追踪、反馈收集、门户设置与租户配置构建了完整能力。通过异步写入、聚合优化、防刷限流与IP预热等手段保障性能与稳定性；借助租户上下文与权限服务实现多租户数据隔离与访问控制。建议在生产环境结合监控与告警，持续优化限流阈值与聚合粒度。

[本节为总结性内容，无需特定文件引用]

## 附录

### 访客数据结构（访问日志）
- 表名：portal_visit_hit
- 字段说明：
  - id：主键
  - tenant_id：租户ID
  - hit_date：统计日（服务器时区）
  - visitor_id：访客匿名ID（Cookie）
  - path：前端路由路径（不含query/hash；超长截断）
  - user_agent：客户端UA
  - source（varchar(32)）：回流来源（share=微信分享链接 / poster=二维码海报；非法或缺失为 NULL）
  - ip：客户端IP（脱敏/截断）
  - ip_region：附加字段（非持久化，用于展示）
  - created_at：记录时间

### 反馈数据结构
- 表名：portal_feedback
- 关键字段：
  - tenant_id、user_id、visitor_id
  - feedback_type、title、content
  - contact_type、contact_value
  - user_agent、client_version、server_version
  - client_ip、page_path
  - status（pending/replied/closed）、pending_append_count
  - replied_by、replied_at、reply_content
  - created_at

### 反馈提交DTO
- 字段：feedbackType、feedbackId、title、content、contactType、contactValue、captchaId、captchaCode、captchaVerifyToken、clientVersion、pagePath

### 多租户隔离与数据权限
- 租户上下文：CurrentUserHolder 提供当前用户与租户ID
- 默认租户：TenantProperties.defaultId 作为回退
- 权限控制：
  - 访客统计：非超级管理员仅能查看当前租户数据
  - 反馈管理：管理员可按租户过滤；超级管理员可全局查询
- 数据域策略：可通过 strictDataScope 控制严格数据域

---

> 本文整理自 Qoder RepoWiki（基于代码自动生成），仅供参考，以代码为准。
