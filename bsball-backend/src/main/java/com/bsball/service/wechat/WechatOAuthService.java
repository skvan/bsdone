package com.bsball.service.wechat;

import com.bsball.config.AccountProperties;
import com.bsball.config.TenantProperties;
import com.bsball.config.WechatProperties;
import com.bsball.exception.BusinessException;
import com.bsball.model.entity.SysRole;
import com.bsball.model.entity.SysTenant;
import com.bsball.model.entity.SysUser;
import com.bsball.model.entity.SysUserRole;
import com.bsball.model.entity.SysUserTenant;
import com.bsball.model.entity.SysUserWechat;
import com.bsball.model.entity.SysWechatAuthTicket;
import com.bsball.repository.SysRoleRepository;
import com.bsball.repository.SysTenantRepository;
import com.bsball.repository.SysUserRepository;
import com.bsball.repository.SysUserRoleRepository;
import com.bsball.repository.SysUserTenantRepository;
import com.bsball.repository.SysUserWechatRepository;
import com.bsball.repository.SysWechatAuthTicketRepository;
import com.bsball.service.AuthService;
import com.bsball.utils.PasswordEncoder;
import com.bsball.utils.WechatOAuthUrlUtil;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Clock;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;

/**
 * 微信注册/登录/绑定服务（Issue #848）。
 * <p>支持两种授权场景：{@code mp}=已认证服务号网页授权（微信内 H5）、{@code web}=开放平台网站应用扫码（PC）；
 * 同一微信通过 unionid（服务号需绑定开放平台）或各端 openid 识别。授权 state 与首次注册票据均一次性、带过期时间。
 * 注意：不得在日志或异常信息中输出 appSecret / access_token。
 */
@Service
public class WechatOAuthService {
    public static final String SCENE_MP = "mp";
    public static final String SCENE_WEB = "web";
    public static final String PURPOSE_LOGIN = "login";
    public static final String PURPOSE_BIND = "bind";
    public static final String PURPOSE_REGISTER = "register";
    public static final String TICKET_TYPE_STATE = "state";
    public static final String TICKET_TYPE_REGISTER = "register";
    public static final String REGISTER_SOURCE = "wechat";
    private static final int STATE_TTL_MINUTES = 10;
    private static final int REGISTER_TICKET_TTL_MINUTES = 10;
    private static final int NICKNAME_MAX = 30;
    private static final int TICKET_NICKNAME_MAX = 128;
    private static final int AVATAR_MAX = 500;
    /** sys_user.avatar 库表为 varchar(255)（见 bsball_backup.sql），写入用户表时按此截断 */
    private static final int AVATAR_USER_MAX = 255;
    private static final int USERNAME_MAX_ATTEMPTS = 8;
    private static final String ALNUM_CHARS = "abcdefghijklmnopqrstuvwxyz0123456789";
    private static final String DEFAULT_NICKNAME = "微信用户";
    private static final SecureRandom RANDOM = new SecureRandom();

    private final WechatProperties props;
    private final WechatOAuthClient client;
    private final SysWechatAuthTicketRepository ticketRepository;
    private final SysUserWechatRepository wechatRepository;
    private final SysUserRepository sysUserRepository;
    private final SysUserTenantRepository sysUserTenantRepository;
    private final SysUserRoleRepository sysUserRoleRepository;
    private final SysRoleRepository sysRoleRepository;
    private final SysTenantRepository sysTenantRepository;
    private final TenantProperties tenantProperties;
    private final AccountProperties accountProperties;
    private final AuthService authService;

    /** 测试可注入时钟（生产默认系统时间） */
    Clock clock = Clock.systemDefaultZone();

    public WechatOAuthService(WechatProperties props, WechatOAuthClient client,
                              SysWechatAuthTicketRepository ticketRepository,
                              SysUserWechatRepository wechatRepository,
                              SysUserRepository sysUserRepository,
                              SysUserTenantRepository sysUserTenantRepository,
                              SysUserRoleRepository sysUserRoleRepository,
                              SysRoleRepository sysRoleRepository,
                              SysTenantRepository sysTenantRepository,
                              TenantProperties tenantProperties,
                              AccountProperties accountProperties,
                              AuthService authService) {
        this.props = props;
        this.client = client;
        this.ticketRepository = ticketRepository;
        this.wechatRepository = wechatRepository;
        this.sysUserRepository = sysUserRepository;
        this.sysUserTenantRepository = sysUserTenantRepository;
        this.sysUserRoleRepository = sysUserRoleRepository;
        this.sysRoleRepository = sysRoleRepository;
        this.sysTenantRepository = sysTenantRepository;
        this.tenantProperties = tenantProperties;
        this.accountProperties = accountProperties;
        this.authService = authService;
    }

    /** 前端入口开关与公开参数（不含任何密钥；webAppId 仅在网站应用配齐时返回） */
    public Map<String, Object> config() {
        boolean mp = props.isMpOAuthConfigured();
        boolean web = props.isWebOAuthConfigured();
        LinkedHashMap<String, Object> out = new LinkedHashMap<>();
        out.put("mpConfigured", mp);
        out.put("webConfigured", web);
        out.put("webAppId", web ? props.getWebAppId() : "");
        return out;
    }

    /** 登录：生成一次性 state 并返回前端授权参数 */
    @Transactional
    public Map<String, Object> createLoginAuthorize(String scene, Long tenantId) {
        validateScene(scene);
        String state = issueState(scene, PURPOSE_LOGIN, tenantId, null);
        return buildAuthorizePayload(scene, state);
    }

    /** 已登录用户绑定微信：生成 bind 用途 state（记录当前用户，防他人 state 混用） */
    @Transactional
    public Map<String, Object> createBindAuthorize(Long userId, Long tenantId, String scene) {
        if (userId == null) {
            throw new BusinessException(401, "请先登录");
        }
        validateScene(scene);
        String state = issueState(scene, PURPOSE_BIND, tenantId, userId);
        return buildAuthorizePayload(scene, state);
    }

    /** 授权回调登录：已绑定直接登录；未绑定返回一次性注册票据（不直接建号） */
    @Transactional
    public Map<String, Object> login(String scene, String code, String state) {
        requireCodeAndState(scene, code, state);
        // 先换微信身份（外部 HTTP）再锁票据消费：避免慢响应期间持有数据库行锁/连接；换码失败不消耗 state
        WechatIdentity identity = exchange(scene, code);
        SysWechatAuthTicket st = consumeState(state, scene, PURPOSE_LOGIN, null);
        SysUserWechat binding = findBindingForLogin(identity);
        if (binding != null) {
            return authService.loginWithoutPassword(requireBoundUser(binding), st.getTenantId());
        }
        if (!accountProperties.isRegisterEnabled()) {
            throw new BusinessException(403, "暂未开放自助注册");
        }
        String registerTicket = issueRegisterTicket(scene, st.getTenantId(), identity);
        LinkedHashMap<String, Object> out = new LinkedHashMap<>();
        out.put("needRegister", true);
        out.put("registerTicket", registerTicket);
        out.put("nickname", identity.nickname());
        out.put("avatarUrl", identity.avatarUrl());
        return out;
    }

    /** 首次微信注册：校验注册票据与协议 → 建号（registerSource=wechat）+ 绑定微信 → 登录 */
    @Transactional
    public Map<String, Object> register(String registerTicket, boolean acceptTerms, boolean acceptPrivacy) {
        if (isBlank(registerTicket)) {
            throw new BusinessException(400, "注册凭证不能为空");
        }
        if (!acceptTerms || !acceptPrivacy) {
            throw new BusinessException(400, "请先阅读并同意服务协议与隐私政策");
        }
        SysWechatAuthTicket t = consumeRegisterTicket(registerTicket);
        WechatIdentity identity = identityFromTicket(t);
        SysUserWechat existing = findBindingByIdentity(identity);
        if (existing != null) {
            return authService.loginWithoutPassword(requireBoundUser(existing), t.getTenantId());
        }
        if (!accountProperties.isRegisterEnabled()) {
            throw new BusinessException(403, "暂未开放自助注册");
        }
        long tid = resolveTenantId(t.getTenantId());
        LocalDateTime now = now();
        SysUser user = createWechatUser(t, now);
        bindTenantAndRole(user.getId(), tid, now);
        wechatRepository.save(newBinding(user.getId(), t, now));
        return authService.loginWithoutPassword(user, tid);
    }

    /** 当前用户微信绑定状态 */
    public Map<String, Object> bindStatus(Long userId) {
        return toStatus(wechatRepository.findByUserIdAndDeletedAtIsNull(userId).orElse(null));
    }

    /** 已登录用户完成绑定（同一账号仅允许绑定一个微信；同微信跨场景可补全 openid/unionid） */
    @Transactional
    public Map<String, Object> bind(Long userId, String scene, String code, String state) {
        if (userId == null) {
            throw new BusinessException(401, "请先登录");
        }
        requireCodeAndState(scene, code, state);
        // 同 login：先换微信身份再消费 state，缩短事务内持有行锁时间
        WechatIdentity identity = exchange(scene, code);
        consumeState(state, scene, PURPOSE_BIND, userId);
        SysUser user = sysUserRepository.findById(userId).orElse(null);
        if (user == null || user.getDeletedAt() != null) {
            throw new BusinessException(404, "用户不存在");
        }
        SysUserWechat other = findBindingByIdentity(identity);
        if (other != null && !Objects.equals(other.getUserId(), userId)) {
            throw new BusinessException(400, "该微信已绑定其他账号");
        }
        SysUserWechat mine = wechatRepository.findByUserIdAndDeletedAtIsNull(userId).orElse(null);
        if (mine != null) {
            if (!sameWechat(mine, identity)) {
                throw new BusinessException(400, "当前账号已绑定其他微信，请先解绑");
            }
            applyIdentity(mine, identity);
            wechatRepository.save(mine);
            return toStatus(mine);
        }
        SysUserWechat binding = new SysUserWechat();
        binding.setUserId(userId);
        LocalDateTime now = now();
        binding.setBoundAt(now);
        binding.setCreatedAt(now);
        binding.setUpdatedAt(now);
        applyIdentity(binding, identity);
        wechatRepository.save(binding);
        return toStatus(binding);
    }

    /** 解绑微信：需已绑定手机号或邮箱（启用），避免无其他登录方式导致锁死；未绑定幂等返回 bound=false */
    @Transactional
    public Map<String, Object> unbind(Long userId) {
        SysUser user = sysUserRepository.findById(userId).orElseThrow(() -> new BusinessException(404, "用户不存在"));
        SysUserWechat binding = wechatRepository.findByUserIdAndDeletedAtIsNull(userId).orElse(null);
        if (binding == null) {
            return toStatus(null);
        }
        if (!hasAlternateCredential(user)) {
            throw new BusinessException(400, "请先绑定手机号或邮箱后再解绑微信，避免无法登录");
        }
        LocalDateTime now = now();
        binding.setDeletedAt(now);
        binding.setUpdatedAt(now);
        wechatRepository.save(binding);
        return toStatus(null);
    }

    /** 定时清理已过期票据（保留 1 天缓冲；默认每日 04:15） */
    @Scheduled(cron = "${app.wechat.ticket-cleanup-cron:0 15 4 * * *}", zone = "Asia/Shanghai")
    @Transactional
    public void cleanupExpiredTickets() {
        ticketRepository.deleteExpiredBefore(now().minusDays(1));
    }

    private String issueState(String scene, String purpose, Long tenantId, Long userId) {
        LocalDateTime now = now();
        SysWechatAuthTicket t = new SysWechatAuthTicket();
        t.setTicket(newToken());
        t.setTicketType(TICKET_TYPE_STATE);
        t.setScene(scene);
        t.setPurpose(purpose);
        t.setTenantId(tenantId);
        t.setUserId(userId);
        t.setExpiresAt(now.plusMinutes(STATE_TTL_MINUTES));
        t.setCreatedAt(now);
        t.setUpdatedAt(now);
        ticketRepository.save(t);
        return t.getTicket();
    }

    private Map<String, Object> buildAuthorizePayload(String scene, String state) {
        boolean mp = SCENE_MP.equals(scene);
        String appId = mp ? props.getAppId() : props.getWebAppId();
        String redirectUri = mp ? props.getMpRedirectUri() : props.getWebRedirectUri();
        String scope = mp ? WechatOAuthUrlUtil.SCOPE_MP : WechatOAuthUrlUtil.SCOPE_WEB;
        String authorizeUrl = mp
                ? WechatOAuthUrlUtil.buildMpAuthorizeUrl(appId, redirectUri, state)
                : WechatOAuthUrlUtil.buildWebQrConnectUrl(appId, redirectUri, state);
        LinkedHashMap<String, Object> out = new LinkedHashMap<>();
        out.put("authorizeUrl", authorizeUrl);
        out.put("appId", appId);
        out.put("scope", scope);
        out.put("redirectUri", redirectUri);
        out.put("state", state);
        return out;
    }

    private void validateScene(String scene) {
        if (SCENE_MP.equals(scene)) {
            if (!props.isMpOAuthConfigured()) {
                throw new BusinessException(503, "微信网页授权未配置");
            }
            return;
        }
        if (SCENE_WEB.equals(scene)) {
            if (!props.isWebOAuthConfigured()) {
                throw new BusinessException(503, "微信扫码登录未配置");
            }
            return;
        }
        throw new BusinessException(400, "不支持的微信授权场景");
    }

    private void requireCodeAndState(String scene, String code, String state) {
        if (isBlank(scene) || isBlank(code) || isBlank(state)) {
            throw new BusinessException(400, "微信授权参数不完整");
        }
    }

    private void requireUnused(SysWechatAuthTicket t, LocalDateTime now, String errorMessage) {
        if (t.getUsedAt() != null || t.getExpiresAt() == null || !t.getExpiresAt().isAfter(now)) {
            throw new BusinessException(400, errorMessage);
        }
    }

    private void markUsed(SysWechatAuthTicket t, LocalDateTime now) {
        t.setUsedAt(now);
        t.setUpdatedAt(now);
        ticketRepository.save(t);
    }

    private SysWechatAuthTicket consumeState(String state, String scene, String purpose, Long userId) {
        SysWechatAuthTicket t = ticketRepository
                .findByTicketAndTicketTypeAndDeletedAtIsNull(state, TICKET_TYPE_STATE)
                .orElseThrow(() -> new BusinessException(400, "授权已失效，请重新发起"));
        LocalDateTime now = now();
        requireUnused(t, now, "授权已失效，请重新发起");
        if (!scene.equals(t.getScene()) || !purpose.equals(t.getPurpose())) {
            throw new BusinessException(400, "授权状态不匹配，请重新发起");
        }
        if (userId != null && !userId.equals(t.getUserId())) {
            throw new BusinessException(400, "授权状态不匹配，请重新发起");
        }
        markUsed(t, now);
        return t;
    }

    private SysWechatAuthTicket consumeRegisterTicket(String ticket) {
        SysWechatAuthTicket t = ticketRepository
                .findByTicketAndTicketTypeAndDeletedAtIsNull(ticket, TICKET_TYPE_REGISTER)
                .orElseThrow(() -> new BusinessException(400, "注册凭证已失效，请重新扫码或授权"));
        LocalDateTime now = now();
        requireUnused(t, now, "注册凭证已失效，请重新扫码或授权");
        markUsed(t, now);
        return t;
    }

    private WechatIdentity exchange(String scene, String code) {
        validateScene(scene);
        boolean mp = SCENE_MP.equals(scene);
        String appId = mp ? props.getAppId() : props.getWebAppId();
        String appSecret = mp ? props.getAppSecret() : props.getWebAppSecret();
        WechatOAuthClient.OAuthTokenResult tok = fetchToken(appId, appSecret, code);
        if (tok == null || !tok.ok()) {
            throw new BusinessException(400, "微信授权失败，请重试");
        }
        if (tok.snapshotUser()) {
            throw new BusinessException(400, "微信授权无效，请重新点击登录");
        }
        WechatOAuthClient.OAuthUserInfoResult info = fetchUserInfo(tok.accessToken(), tok.openid());
        if (info == null || !info.ok()) {
            throw new BusinessException(502, "微信用户信息获取失败");
        }
        String unionid = firstNonBlank(tok.unionid(), info.unionid());
        String openid = firstNonBlank(info.openid(), tok.openid());
        return new WechatIdentity(scene, openid, unionid, info.nickname(), info.headImgUrl());
    }

    private WechatOAuthClient.OAuthTokenResult fetchToken(String appId, String appSecret, String code) {
        try {
            return client.fetchOAuthToken(appId, appSecret, code);
        } catch (RuntimeException e) {
            throw new BusinessException(502, "微信服务暂不可用");
        }
    }

    private WechatOAuthClient.OAuthUserInfoResult fetchUserInfo(String accessToken, String openid) {
        try {
            return client.fetchOAuthUserInfo(accessToken, openid);
        } catch (RuntimeException e) {
            throw new BusinessException(502, "微信服务暂不可用");
        }
    }

    private SysUserWechat findBindingForLogin(WechatIdentity identity) {
        SysUserWechat binding = findBindingByIdentity(identity);
        if (binding == null) {
            return null;
        }
        applyIdentity(binding, identity);
        wechatRepository.save(binding);
        return binding;
    }

    private SysUserWechat findBindingByIdentity(WechatIdentity identity) {
        if (!isBlank(identity.unionid())) {
            SysUserWechat byUnionid = wechatRepository.findByUnionidAndDeletedAtIsNull(identity.unionid()).orElse(null);
            if (byUnionid != null) {
                return byUnionid;
            }
        }
        if (SCENE_MP.equals(identity.scene())) {
            return wechatRepository.findByOpenidMpAndDeletedAtIsNull(identity.openid()).orElse(null);
        }
        return wechatRepository.findByOpenidWebAndDeletedAtIsNull(identity.openid()).orElse(null);
    }

    private SysUser requireBoundUser(SysUserWechat binding) {
        SysUser user = sysUserRepository.findById(binding.getUserId()).orElse(null);
        if (user == null || user.getDeletedAt() != null) {
            throw new BusinessException(403, "该微信绑定的账号不存在或已注销");
        }
        return user;
    }

    private void applyIdentity(SysUserWechat binding, WechatIdentity identity) {
        applyUnionid(binding, identity);
        applySceneOpenid(binding, identity);
        if (!isBlank(identity.nickname())) {
            binding.setNickname(truncate(identity.nickname(), TICKET_NICKNAME_MAX));
        }
        if (!isBlank(identity.avatarUrl())) {
            binding.setAvatarUrl(truncate(identity.avatarUrl(), AVATAR_MAX));
        }
        binding.setUpdatedAt(now());
    }

    private void applyUnionid(SysUserWechat binding, WechatIdentity identity) {
        if (isBlank(identity.unionid())) {
            return;
        }
        if (isBlank(binding.getUnionid())) {
            SysUserWechat clash = wechatRepository.findByUnionidAndDeletedAtIsNull(identity.unionid()).orElse(null);
            if (clash != null && !Objects.equals(clash.getId(), binding.getId())) {
                throw new BusinessException(400, "该微信已绑定其他账号");
            }
            binding.setUnionid(identity.unionid());
            return;
        }
        if (!binding.getUnionid().equals(identity.unionid())) {
            throw new BusinessException(400, "微信身份不一致，请联系管理员");
        }
    }

    private void applySceneOpenid(SysUserWechat binding, WechatIdentity identity) {
        boolean mp = SCENE_MP.equals(identity.scene());
        String existing = mp ? binding.getOpenidMp() : binding.getOpenidWeb();
        if (isBlank(existing)) {
            SysUserWechat clash = mp
                    ? wechatRepository.findByOpenidMpAndDeletedAtIsNull(identity.openid()).orElse(null)
                    : wechatRepository.findByOpenidWebAndDeletedAtIsNull(identity.openid()).orElse(null);
            if (clash != null && !Objects.equals(clash.getId(), binding.getId())) {
                throw new BusinessException(400, "该微信已绑定其他账号，请先解绑后再试");
            }
            if (mp) {
                binding.setOpenidMp(identity.openid());
            } else {
                binding.setOpenidWeb(identity.openid());
            }
            return;
        }
        if (!existing.equals(identity.openid())) {
            throw new BusinessException(400, "微信身份不一致，请联系管理员");
        }
    }

    private boolean sameWechat(SysUserWechat mine, WechatIdentity identity) {
        boolean sameUnionid = !isBlank(mine.getUnionid()) && !isBlank(identity.unionid())
                && mine.getUnionid().equals(identity.unionid());
        boolean sameSceneOpenid = SCENE_MP.equals(identity.scene())
                ? !isBlank(mine.getOpenidMp()) && mine.getOpenidMp().equals(identity.openid())
                : !isBlank(mine.getOpenidWeb()) && mine.getOpenidWeb().equals(identity.openid());
        return sameUnionid || sameSceneOpenid;
    }

    private String issueRegisterTicket(String scene, Long tenantId, WechatIdentity identity) {
        LocalDateTime now = now();
        SysWechatAuthTicket t = new SysWechatAuthTicket();
        t.setTicket(newToken());
        t.setTicketType(TICKET_TYPE_REGISTER);
        t.setScene(scene);
        t.setPurpose(PURPOSE_REGISTER);
        t.setTenantId(tenantId);
        t.setUnionid(blankToNull(identity.unionid()));
        t.setOpenidMp(SCENE_MP.equals(scene) ? blankToNull(identity.openid()) : null);
        t.setOpenidWeb(SCENE_WEB.equals(scene) ? blankToNull(identity.openid()) : null);
        t.setNickname(truncate(identity.nickname(), TICKET_NICKNAME_MAX));
        t.setAvatarUrl(truncate(identity.avatarUrl(), AVATAR_MAX));
        t.setExpiresAt(now.plusMinutes(REGISTER_TICKET_TTL_MINUTES));
        t.setCreatedAt(now);
        t.setUpdatedAt(now);
        ticketRepository.save(t);
        return t.getTicket();
    }

    private WechatIdentity identityFromTicket(SysWechatAuthTicket t) {
        boolean mp = SCENE_MP.equals(t.getScene());
        String openid = mp ? t.getOpenidMp() : t.getOpenidWeb();
        return new WechatIdentity(t.getScene(), nullToEmpty(openid), nullToEmpty(t.getUnionid()),
                nullToEmpty(t.getNickname()), nullToEmpty(t.getAvatarUrl()));
    }

    private SysUser createWechatUser(SysWechatAuthTicket t, LocalDateTime now) {
        SysUser user = new SysUser();
        user.setUsername(generateUsername());
        user.setNickname(sanitizeNickname(t.getNickname()));
        user.setAvatar(truncate(t.getAvatarUrl(), AVATAR_USER_MAX));
        user.setPassword(PasswordEncoder.encode(randomAlnum(32)));
        user.setStatus(1);
        user.setTermsAcceptedAt(now);
        user.setPrivacyAcceptedAt(now);
        user.setRegisterSource(REGISTER_SOURCE);
        user.setCreatedAt(now);
        user.setUpdatedAt(now);
        sysUserRepository.save(user);
        return user;
    }

    private SysUserWechat newBinding(Long userId, SysWechatAuthTicket t, LocalDateTime now) {
        SysUserWechat binding = new SysUserWechat();
        binding.setUserId(userId);
        binding.setUnionid(blankToNull(t.getUnionid()));
        binding.setOpenidMp(blankToNull(t.getOpenidMp()));
        binding.setOpenidWeb(blankToNull(t.getOpenidWeb()));
        binding.setNickname(sanitizeNickname(t.getNickname()));
        binding.setAvatarUrl(truncate(t.getAvatarUrl(), AVATAR_MAX));
        binding.setBoundAt(now);
        binding.setCreatedAt(now);
        binding.setUpdatedAt(now);
        return binding;
    }

    private String generateUsername() {
        for (int i = 0; i < USERNAME_MAX_ATTEMPTS; i++) {
            String candidate = "wx" + randomAlnum(8);
            if (sysUserRepository.findByUsernameAndDeletedAtIsNull(candidate).isEmpty()) {
                return candidate;
            }
        }
        throw new BusinessException(500, "用户名生成失败，请重试");
    }

    private void bindTenantAndRole(Long userId, long tenantId, LocalDateTime now) {
        SysUserTenant ut = new SysUserTenant();
        ut.setUserId(userId);
        ut.setTenantId(tenantId);
        ut.setCreatedAt(now);
        ut.setUpdatedAt(now);
        sysUserTenantRepository.save(ut);
        assignDefaultRole(userId, tenantId, now);
    }

    private void assignDefaultRole(Long userId, long tenantId, LocalDateTime now) {
        String roleCode = accountProperties.getDefaultRoleCode();
        SysRole role = sysRoleRepository.findByTenantIdIsNullAndCode(roleCode).orElse(null);
        if (role == null) {
            role = sysRoleRepository.findByTenantIdAndCode(tenantId, roleCode).orElse(null);
        }
        if (role == null) {
            return;
        }
        SysUserRole ur = new SysUserRole();
        ur.setUserId(userId);
        ur.setRoleId(role.getId());
        ur.setCreatedAt(now);
        ur.setUpdatedAt(now);
        sysUserRoleRepository.save(ur);
    }

    private long resolveTenantId(Long tenantId) {
        if (tenantId != null && tenantId > 0L) {
            SysTenant t = sysTenantRepository.findById(tenantId).orElse(null);
            if (t == null || t.getDeletedAt() != null || (t.getStatus() != null && t.getStatus() == 0)) {
                throw new BusinessException(400, "租户无效或已停用");
            }
            return tenantId;
        }
        return tenantProperties.getDefaultId();
    }

    private Map<String, Object> toStatus(SysUserWechat binding) {
        LinkedHashMap<String, Object> out = new LinkedHashMap<>();
        if (binding == null) {
            out.put("bound", false);
            return out;
        }
        out.put("bound", true);
        out.put("nickname", binding.getNickname());
        out.put("avatarUrl", binding.getAvatarUrl());
        out.put("boundAt", binding.getBoundAt());
        return out;
    }

    private boolean hasAlternateCredential(SysUser user) {
        boolean phone = !isBlank(user.getPhone()) && user.getPhoneVerified() != null && user.getPhoneVerified() == 1;
        boolean email = !isBlank(user.getEmail()) && user.getEmailVerified() != null && user.getEmailVerified() == 1;
        return phone || email;
    }

    private LocalDateTime now() {
        return LocalDateTime.now(clock);
    }

    private static String newToken() {
        return UUID.randomUUID().toString().replace("-", "");
    }

    private static String randomAlnum(int length) {
        StringBuilder sb = new StringBuilder(length);
        for (int i = 0; i < length; i++) {
            sb.append(ALNUM_CHARS.charAt(RANDOM.nextInt(ALNUM_CHARS.length())));
        }
        return sb.toString();
    }

    private static String sanitizeNickname(String nickname) {
        String nick = nickname == null ? "" : nickname.trim();
        if (nick.isEmpty()) {
            return DEFAULT_NICKNAME;
        }
        return truncate(nick, NICKNAME_MAX);
    }

    private static String truncate(String value, int maxCodePoints) {
        if (value == null) {
            return null;
        }
        String v = value.trim();
        int cp = v.codePointCount(0, v.length());
        if (cp <= maxCodePoints) {
            return v;
        }
        return v.substring(0, v.offsetByCodePoints(0, maxCodePoints));
    }

    private static String firstNonBlank(String a, String b) {
        if (!isBlank(a)) {
            return a.trim();
        }
        return isBlank(b) ? "" : b.trim();
    }

    private static String blankToNull(String value) {
        return isBlank(value) ? null : value.trim();
    }

    private static String nullToEmpty(String value) {
        return value == null ? "" : value.trim();
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }

    private record WechatIdentity(String scene, String openid, String unionid, String nickname, String avatarUrl) {
    }
}
