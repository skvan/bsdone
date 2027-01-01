# 认证授权API

## 目录
1. [简介](#简介)
2. [项目结构](#项目结构)
3. [核心组件](#核心组件)
4. [架构总览](#架构总览)
5. [接口详细文档](#接口详细文档)
6. [依赖关系分析](#依赖关系分析)
7. [性能与安全考虑](#性能与安全考虑)
8. [故障排查指南](#故障排查指南)
9. [结论](#结论)
10. [附录：错误码与响应格式](#附录错误码与响应格式)

## 简介
本文件面向调用方，系统化说明认证授权相关API的HTTP方法、URL模式、请求参数、响应格式、JWT令牌机制（生成、验证、刷新）、账户管理接口（个人资料查询与修改、密码重置等），以及安全机制（验证码、防暴力破解）和错误处理方式。所有说明均基于代码实现进行归纳总结，便于前后端对接与集成。

## 项目结构
认证授权能力由以下层次组成：
- API层：暴露HTTP接口，负责参数解析、鉴权头处理、租户上下文解析、统一结果封装。
- 服务层：业务逻辑编排，包括登录注册、个人信息管理、短信/邮件验证码校验、权限与菜单计算等。
- 基础设施：JWT签发与校验、全局异常处理、配置项（JWT过期时间、是否开放自助注册等）。

```mermaid
graph TB
Client["客户端"] --> API_Auth["认证API<br/>/auth/*"]
Client --> API_AccountAuth["账号认证API<br/>/auth/*"]
Client --> API_Profile["账户资料API<br/>/account/*, /auth/password/*"]
API_Auth --> Svc_Auth["AuthService"]
API_AccountAuth --> Svc_Register["AccountRegisterService"]
API_Profile --> Svc_Profile["AccountProfileService"]
Svc_Auth --> Jwt["JwtService"]
Svc_Auth --> Repo["用户/租户/角色/菜单仓储"]
Svc_Register --> Sms["SmsService"]
Svc_Profile --> Email["EmailService"]
Svc_Profile --> Sms
Svc_Profile --> Repo
ApiEx["全局异常处理器"] --> Client
```

## 核心组件
- 认证API（AuthApi）：提供登录、获取当前用户信息、验证码选项与图片、点击/拖拽验证码校验、切换租户、修改密码等。
- 账号认证API（AccountAuthApi）：提供法律条款获取、发送短信验证码、手机号注册、手机号验证码登录。
- 账户资料API（AccountProfileApi）：提供个人资料查询与更新、绑定邮箱、更换手机、忘记密码发码、重置密码。
- 微信认证API（WechatOAuthApi / AccountWechatApi）：微信注册/登录授权与已登录用户微信绑定管理（Issue #848，见下文 21-28）。
- 认证服务（AuthService）：用户名/手机号+密码登录、无密登录、切换租户、获取当前用户信息、修改密码、构建用户权限与菜单信息。
- JWT服务（JwtService）：根据配置签发JWT、校验Bearer Token、提取用户ID与租户ID。
- 注册服务（AccountRegisterService）：注册流程（含短信验证码校验、默认角色分配）、手机号验证码登录。
- 资料服务（AccountProfileService）：个人资料读写、邮箱绑定、手机号变更、密码找回与重置。
- 统一响应（Result）：标准返回体结构，包含code/msg/detail/data/timestamp。
- 全局异常处理（GlobalExceptionHandler）：将业务异常与系统异常映射为HTTP状态码与统一响应。

## 架构总览
认证流程关键路径如下：
- 登录：客户端提交用户名/手机号与密码，服务端校验验证码策略、校验凭据、检查租户权限、签发JWT并返回用户信息。
- 获取当前用户：携带Authorization: Bearer <token>，服务端解析JWT得到userId与tenantId，返回用户信息。
- 切换租户：在已登录状态下，传入新租户ID，校验权限后重新签发JWT。
- 修改密码：在已登录状态下，校验旧密码并设置新密码。
- 注册/手机号登录：通过短信验证码完成注册或免密登录，成功后直接返回JWT。
- 密码找回：通过短信或邮箱通道发送验证码，再使用验证码重置密码。

```mermaid
sequenceDiagram
participant C as "客户端"
participant A as "AuthApi"
participant S as "AuthService"
participant J as "JwtService"
participant R as "仓储/服务"
C->>A : POST /auth/login {username,password,tenantId?}
A->>A : 解析租户/验证码策略
A->>S : login(username,password,tenantId)
S->>R : 校验用户/密码/状态/租户权限
S->>J : createToken(userId, tenantId)
J-->>S : token
S-->>A : {token,user}
A-->>C : Result{code,msg,data}
```

## 接口详细文档

### 通用约定
- 基础路径
  - 认证相关：/auth
  - 账号认证（短信/注册）：/auth
  - 账户资料：/account 与 /auth/password
- 认证方式
  - 需要登录的接口通过请求头 Authorization: Bearer <jwt> 传递令牌。
- 租户上下文
  - 可通过请求体中的 tenantId 或 tenantCode，或请求头 X-Tenant-Code 指定目标租户；未指定时按默认策略解析。
- 统一响应体
  - code：业务状态码（如200成功，400/401/403/404/429等）
  - msg：提示信息
  - detail：可选的详细信息
  - data：业务数据
  - timestamp：响应时间戳

### 认证接口（/auth）

#### 1) 登录
- 方法：POST
- URL：/auth/login
- 请求体字段
  - username：用户名或手机号（支持手机号正则匹配）
  - password：密码
  - tenantId：可选，目标租户ID
  - tenantCode：可选，目标租户编码
  - 其他验证码相关字段：由验证码策略动态决定（见“验证码”章节）
- 响应data
  - token：JWT字符串
  - user：用户信息对象（包含id、username、nickname、roleIds、menuPaths、perms、tenantId、tenantCode、tenants、strictDataScope、superAdmin、tenantAdmin等）
- 行为要点
  - 登录前可能触发验证码校验；成功后消费验证码。
  - 记录登录日志（可配置）。
  - 非超级管理员需具备目标租户访问权限。

#### 2) 获取当前用户信息
- 方法：GET
- URL：/auth/me
- 请求头：Authorization: Bearer <jwt>
- 响应data
  - user：当前用户信息（同登录返回的用户信息），另含以下三字段（当前租户口径，任务 #38 门户入口与 MY TEAM 闸门的唯一权威来源）：
    - roleCodes：当前租户生效的角色代码列表（平台级角色＋本租户角色，已去重排序）
    - teamIds：当前租户下 `bs_team_manager` 活跃记录对应的球队 ID 列表（已去重排序）
    - features：当前租户下账号级功能授权键列表（如 `quick_record`，见《系统管理API》账号功能授权）

#### 3) 验证码选项
- 方法：GET
- URL：/auth/captcha/options
- 查询参数
  - tenantId：可选
  - tenantCode：可选
  - 或通过请求头 X-Tenant-Code 指定
- 响应data
  - 返回当前租户下验证码启用策略与类型等信息（由验证码服务提供）

#### 4) 获取验证码图片
- 方法：GET
- URL：/auth/captcha/image
- 查询参数：同上（tenantId/tenantCode/X-Tenant-Code）
- 响应data
  - 返回验证码图片相关信息（如base64或图片地址，具体由验证码服务定义）

#### 5) 校验点击验证码
- 方法：POST
- URL：/auth/captcha/verify-click
- 请求体：包含验证码交互数据及租户标识（tenantId/tenantCode/X-Tenant-Code）
- 响应data：校验结果

#### 6) 校验拖拽验证码
- 方法：POST
- URL：/auth/captcha/verify-drag
- 请求体：包含验证码交互数据及租户标识
- 响应data：校验结果

#### 7) 切换租户
- 方法：POST
- URL：/auth/switch-tenant
- 请求头：Authorization: Bearer <jwt>
- 请求体
  - tenantId：必填，目标租户ID
- 响应data
  - token：新的JWT（对应新租户）
  - user：在新租户下的用户信息

#### 8) 修改密码
- 方法：PATCH
- URL：/auth/change-password
- 请求头：Authorization: Bearer <jwt>
- 请求体
  - oldPassword：旧密码
  - newPassword：新密码（至少6位）
- 响应data：空对象

### 账号认证接口（/auth）

#### 9) 获取法律条款
- 方法：GET
- URL：/auth/legal-docs
- 响应data
  - privacyPolicy：隐私政策条目（id/title/summary/type）
  - termsOfService：服务条款条目（id/title/summary/type）

#### 10) 发送短信验证码
- 方法：POST
- URL：/auth/sms/send
- 请求体
  - phone：手机号
  - scene：场景（如 register、login、reset_password、bind_email、bind_phone 等）
  - tenantId/tenantCode/X-Tenant-Code：可选，用于确定租户
- 行为
  - 可能触发验证码校验（防刷）
  - 发送验证码到指定手机号
- 响应data
  - sent：true

#### 11) 手机号注册
- 方法：POST
- URL：/auth/register
- 请求体
  - phone：手机号
  - smsCode：短信验证码
  - username：用户名（小写字母+数字，4-16位，不能纯数字）
  - password：密码（至少6位）
  - acceptTerms：是否同意服务条款
  - acceptPrivacy：是否同意隐私政策
  - tenantId/tenantCode/X-Tenant-Code：可选
- 行为
  - 校验验证码、用户名唯一性、手机号唯一性
  - 自动分配默认角色并加入租户
  - 注册成功后直接返回登录态（token + user）
- 响应data
  - token：JWT
  - user：用户信息

#### 12) 手机号验证码登录
- 方法：POST
- URL：/auth/login-by-phone
- 请求体
  - phone：手机号
  - smsCode：短信验证码
  - tenantId/tenantCode/X-Tenant-Code：可选
- 响应data
  - token：JWT
  - user：用户信息

### 账户管理接口（/account 与 /auth/password）

#### 13) 获取个人资料
- 方法：GET
- URL：/account/profile
- 请求头：Authorization: Bearer <jwt>
- 响应data
  - id、username、nickname、realName、avatar、email、emailVerified、phone、phoneVerified、gender、birthDate

#### 14) 更新个人资料
- 方法：PUT
- URL：/account/profile
- 请求头：Authorization: Bearer <jwt>
- 请求体（可选字段）
  - nickname：昵称（非空，不超过30字）
  - realName：真实姓名（不超过20字）
  - birthDate：出生日期
  - gender：性别（0/1/2）
- 响应data：更新后的个人资料

#### 15) 发送邮箱验证码
- 方法：POST
- URL：/account/email/send-code
- 请求头：Authorization: Bearer <jwt>
- 请求体
  - email：邮箱地址
- 行为：发送绑定邮箱验证码
- 响应data：sent=true

#### 16) 绑定邮箱
- 方法：POST
- URL：/account/email/bind
- 请求头：Authorization: Bearer <jwt>
- 请求体
  - email：邮箱地址
  - code：邮箱验证码
- 响应data：更新后的个人资料

#### 17) 更换手机号
- 方法：POST
- URL：/account/phone/change
- 请求头：Authorization: Bearer <jwt>
- 请求体
  - phone：新手机号
  - smsCode：短信验证码
- 响应data：更新后的个人资料

#### 18) 忘记密码发送验证码
- 方法：POST
- URL：/auth/password/forgot
- 请求体
  - channel：channel=phone 或 channel=email
  - account：手机号或邮箱
- 行为：校验渠道与账号存在性，发送验证码
- 响应data：sent=true

#### 19) 重置密码
- 方法：POST
- URL：/auth/password/reset
- 请求体
  - channel：channel=phone 或 channel=email
  - account：手机号或邮箱
  - code：验证码
  - newPassword：新密码（至少6位）
- 行为：校验验证码并重置密码
- 响应data：reset=true

#### 20) 本人球员档案（SELF 通道）
- 方法/URL：
  - GET /account/player-profile：取当前账号认领的球员档案（无则 data=null）；支持可选 `playerId` 查询参数（仅超级管理员可传，用于查看任意球员完整档案以编辑；非超管 403「仅超级管理员可查看其他球员档案」，目标不存在/已软删 404「球员不存在」；Issue #862）
  - POST /account/player-profile：自助建档（body=Player 草稿；支持 gender（0/1/2，非必填，越界钳 0））
  - PUT /account/player-profile/{playerId}：本人档案编辑；超管可在「我的主场」目标球员模式按同一 SELF 白名单通道保存任意球员资料（Issue #862）
- 请求头：Authorization: Bearer <jwt>
- 权限：仅档案本人可写；超管/租管按既有范围规则放行；其他账号返回 403
- PUT 请求体：仅白名单字段生效，包括姓名/英文名/昵称/身高/体重/投打/性别（`gender`，0/1/2，非必填，越界钳 0）/出生日期/所在地（字段名 birthPlace）/学历/选秀/首秀/联系电话/联系邮箱/简介/头像/背景图/个人展示守位（`profilePositions`）；`profilePositions` 仅用于个人资料与个人主场展示，不参与比赛统计与排行
- 联系方式展示开关（Issue #463）：`contactPhonePublic`/`contactEmailPublic`（integer 0/1，可选，缺省保留原值），1=公开（默认）、0=隐藏；关闭后 guest 公开的 GET /player/{id}、GET /player/list（含 `?deleted=true` 回收站）出口对非本人/所属球队管理者/本租户成员租管/超管的查看者脱敏对应联系字段（跨租户管理员不豁免）
- teamEntries 自助白名单：仅允许取消当前球队（current true→false）与删除无比赛记录的球队经历；新增经历/重新入队走球队邀请，改动背号或经历中的守位返回 403

### 微信注册/登录与绑定（Issue #848）

> 配置：`app.wechat` 复用服务号 `app-id/app-secret`（微信内网页授权，scope=`snsapi_userinfo`）；新增开放平台网站应用 `web-app-id/web-app-secret`（PC 扫码登录，scope=`snsapi_login`）与授权回调页 `mp-redirect-uri/web-redirect-uri`。env：`WECHAT_WEB_APP_ID`、`WECHAT_WEB_APP_SECRET`、`WECHAT_MP_REDIRECT_URI`、`WECHAT_WEB_REDIRECT_URI`（真实值仅服务器 EnvironmentFile 注入；yml 仅空默认值）。未配置对应场景时该场景入口不可用。

#### 21) 微信登录入口配置
- 方法：GET
- URL：`/auth/wechat/config`
- 权限：免登录（guest 白名单 `/auth/wechat`；迁移 `V20261227100000__wechat_login.sql` 亦登记 `sys_api` 并授权全部角色含 guest）
- 响应data：`mpConfigured`（服务号网页授权是否可用）、`webConfigured`（网站应用扫码是否可用）、`webAppId`（仅 `webConfigured=true` 时返回，非机密）

#### 22) 发起微信登录授权
- 方法：POST
- URL：`/auth/wechat/authorize`
- 请求体：`scene`（`mp`=微信内网页授权 / `web`=网站应用扫码）、`tenantId`/`tenantCode`/`X-Tenant-Code`（可选，确定租户）
- 行为：生成一次性 `state`（10 分钟有效，落库 `sys_wechat_auth_ticket`，`ticket_type=state`、`purpose=login`）并返回前端授权参数
- 响应data：`authorizeUrl`（已按微信要求的参数顺序拼接）、`appId`、`scope`、`redirectUri`、`state`（前端内嵌 `WxLogin` 二维码时使用 `appId/scope/redirectUri/state`）
- 失败语义：400 场景非法；503 对应场景未配置

#### 23) 微信授权回调登录
- 方法：POST
- URL：`/auth/wechat/login`
- 请求体：`scene`、`code`、`state`
- 行为
  - 校验并消费一次性 `state`（已用/过期/场景或用途不符 → 400）
  - 后端用 `code` 调 `sns/oauth2/access_token`、`sns/userinfo` 换 openid/unionid/昵称/头像；微信「快照页」虚拟账号（`is_snapshotuser=1`）拒绝
  - 已绑定：按 `unionid` → 对应场景 `openid` 兜底查 `sys_user_wechat`，补齐缺失 openid/资料快照后复用 `AuthService.loginWithoutPassword` 登录（登录日志同既有登录）
  - 未绑定：不直接建号，返回一次性 `registerTicket`（10 分钟有效）；自助注册关闭时 403
- 响应data：已绑定为 `token` + `user`（同 `/auth/login-by-phone`）；未绑定为 `needRegister=true`、`registerTicket`、`nickname`、`avatarUrl`
- 失败语义：400 参数/授权失败/state 失效；403 未开放注册或绑定账号已注销；502 微信服务不可用（不透出凭证）

#### 24) 首次微信注册
- 方法：POST
- URL：`/auth/wechat/register`
- 请求体：`registerTicket`、`acceptTerms`、`acceptPrivacy`
- 行为
  - 必须同意服务协议与隐私政策（400）；校验并消费注册票据（一次性、过期/已用 → 400）；票据消费在事务内加行锁，同一票据并发/重放提交只有一个成功，其余 400，不会重复建号；若该微信已被其它流程绑定则直接登录既有账号
  - 自助注册关闭时 403；租户无效或停用 400
  - 创建 `sys_user`：用户名自动生成 `wx` + 8 位小写字母数字，昵称取微信昵称（截 30 字，空则「微信用户」），头像取微信头像，随机密码，`registerSource='wechat'`，记录协议同意时间；按既有注册流程写 `sys_user_tenant` 与默认角色；写 `sys_user_wechat` 绑定（`bound_at`）
  - 返回登录态（`token` + `user`），写登录日志
- 说明：不强制补手机号；手机号/邮箱可在个人资料中后补（`/account/phone/change`、`/account/email/bind`）

#### 25) 当前用户微信绑定状态
- 方法：GET
- URL：`/account/wechat`
- 请求头：Authorization: Bearer `<jwt>`
- 响应data：`bound`（boolean）；已绑定时含 `nickname`、`avatarUrl`、`boundAt`

#### 26) 发起微信绑定授权
- 方法：POST
- URL：`/account/wechat/bind/authorize`
- 请求头：Authorization: Bearer `<jwt>`
- 请求体：`scene`（`mp`/`web`）
- 行为：生成 `purpose=bind` 的一次性 state（记录 `user_id` 与当前租户），返回结构同 `/auth/wechat/authorize`
- 失败语义：400 场景非法；503 未配置

#### 27) 完成微信绑定
- 方法：POST
- URL：`/account/wechat/bind`
- 请求头：Authorization: Bearer `<jwt>`
- 请求体：`scene`、`code`、`state`
- 行为
  - 校验 state 的 `purpose=bind` 且 `user_id` 为当前用户（不符 400）
  - 该微信已绑定其他账号 → 400「该微信已绑定其他账号」
  - 当前账号已绑定其他微信 → 400「当前账号已绑定其他微信，请先解绑」；同一微信跨场景（如先 `mp` 后 `web`，unionid 相同或同场景 openid 相同）可补全缺失的 `openid_mp`/`openid_web`/`unionid` 与资料快照
- 响应data：绑定状态（同 `/account/wechat`）

#### 28) 解绑微信
- 方法：POST
- URL：`/account/wechat/unbind`
- 请求头：Authorization: Bearer `<jwt>`
- 行为：须已绑定并验证手机号或邮箱（否则 400「请先绑定手机号或邮箱后再解绑微信，避免无法登录」）；软删 `sys_user_wechat` 行；本就未绑定幂等返回 `bound=false`
- 响应data：`bound=false`

#### 微信登录口径与边界
- `unionid` 需服务号绑定到同一微信开放平台账号后才返回；未绑定（或网页授权只返回 openid）时按对应场景 openid 兜底识别（`mp`→`openid_mp`、`web`→`openid_web`），两端视为各自独立的绑定，不会自动合并到同一账号；服务号绑定开放平台后同一微信以 `unionid` 自动识别为同一人。已绑定的不同微信账号不会自动合并（同一账号绑定其他微信、或微信已绑其他账号均 400 拒绝）。
- 授权链接参数顺序固定（`appid → redirect_uri → response_type → scope → state`，并以 `#wechat_redirect` 结尾）；网页授权必须由用户点击按钮触发（非交互直接跳转会被微信降级为快照页，快照页账号登录被拒绝）。
- 绑定表部分唯一索引：`user_id`/`unionid`/`openid_mp`/`openid_web` 各自在 `deleted_at IS NULL` 下唯一（软删后可重新绑定）；`applyIdentity` 在补填 unionid/openid 前做占用校验，冲突返回 400 而非撞索引 500。
- 一次性票据（`sys_wechat_auth_ticket`）在事务内加行锁消费；默认每日 04:15（`app.wechat.ticket-cleanup-cron`）清理 1 天前已过期的票据；微信 OAuth HTTP 调用 connect/read 超时各 10 秒，先换码再消费票据，换码失败不消耗 state。
- 登录/注册写 `sys_login_log`；未绑定返回 `needRegister=true` 的中间态不记成功登录日志。

## 依赖关系分析
- API层依赖服务层进行业务编排，服务层依赖仓储与外部服务（短信、邮件）。
- JWT服务独立于业务，提供统一的令牌签发与校验。
- 全局异常处理器集中处理业务异常与系统异常，保证响应一致性。

```mermaid
classDiagram
class AuthApi
class AccountAuthApi
class AccountProfileApi
class AuthService
class AccountRegisterService
class AccountProfileService
class JwtService
class GlobalExceptionHandler
AuthApi --> AuthService : "调用"
AccountAuthApi --> AccountRegisterService : "调用"
AccountProfileApi --> AccountProfileService : "调用"
AuthService --> JwtService : "签发/校验"
AccountRegisterService --> JwtService : "间接(通过AuthService)"
AccountProfileService --> JwtService : "解析用户ID"
GlobalExceptionHandler --> AuthApi : "捕获异常"
GlobalExceptionHandler --> AccountAuthApi : "捕获异常"
GlobalExceptionHandler --> AccountProfileApi : "捕获异常"
```

## 性能与安全考虑

### JWT令牌机制
- 签发
  - 使用HS256签名，密钥长度至少32字节，过期时间可配置（默认7天）。
  - 载荷包含用户ID与租户ID，支持可选issuer与audience。
- 校验
  - 通过Authorization: Bearer <token> 传入，服务端解析出userId与tenantId。
  - 过期或签名错误会返回明确的错误提示。
- 刷新
  - 当前实现未提供独立的“刷新令牌”接口。通常做法是：前端在令牌即将过期时引导用户重新登录或使用切换租户接口重新签发新令牌。

### 验证码与防暴力破解
- 验证码策略
  - 登录前可获取验证码选项与图片；支持点击与拖拽两种校验方式。
  - 登录成功后会消费验证码，避免重复使用。
- 防刷措施
  - 发送短信验证码前可能触发验证码校验。
  - 全局异常处理中包含429（Too Many Requests）状态码映射，表明系统具备限流能力（结合RateLimitFilter等组件）。
- 建议
  - 对敏感操作（登录、注册、改密）开启验证码。
  - 合理配置短信/邮箱验证码频率限制。

### 密码安全
- 密码存储采用加密存储，支持从明文到加密的平滑迁移。
- 修改密码与重置密码均要求新密码至少6位。

## 故障排查指南
- 常见错误
  - 401 未授权：令牌缺失、过期或无效；请先登录或刷新令牌。
  - 403 禁止访问：账号禁用、无租户权限、无权切换租户。
  - 400 参数错误：用户名/密码/手机号/邮箱格式不合法或不符合规则。
  - 404 资源不存在：用户不存在或渠道无效。
  - 429 请求过多：触发限流或验证码风控，请稍后再试。
- 定位步骤
  - 检查请求头Authorization是否正确携带Bearer令牌。
  - 检查租户上下文是否通过tenantId/tenantCode/X-Tenant-Code正确传递。
  - 查看响应体中的code/msg/detail以快速定位问题。
  - 若涉及验证码，先调用验证码选项接口确认策略，再按流程获取并校验验证码。

## 结论
本认证授权体系通过清晰的API分层、统一的响应格式、完善的JWT机制与验证码防护，提供了健壮的登录注册、账户管理与密码找回能力。调用方应遵循租户上下文与认证头规范，合理使用验证码与限流策略，确保安全性与稳定性。

## 附录：错误码与响应格式

### 统一响应体结构
- code：业务状态码
- msg：提示信息
- detail：可选详情
- data：业务数据
- timestamp：响应时间戳

### 常用错误码
- 200：成功
- 400：参数错误
- 401：未授权（令牌无效/过期）
- 403：禁止访问（账号禁用/无权限）
- 404：资源不存在
- 429：请求过多（限流/风控）

---

> 本文整理自 Qoder RepoWiki（基于代码自动生成），仅供参考，以代码为准。
