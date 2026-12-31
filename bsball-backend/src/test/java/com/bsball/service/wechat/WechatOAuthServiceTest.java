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
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@DisplayName("WechatOAuthService：配置/授权/登录/注册")
class WechatOAuthServiceTest {

    private static final LocalDateTime NOW = LocalDateTime.of(2026, 12, 27, 8, 0);

    @Mock
    WechatOAuthClient client;
    @Mock
    SysWechatAuthTicketRepository ticketRepository;
    @Mock
    SysUserWechatRepository wechatRepository;
    @Mock
    SysUserRepository sysUserRepository;
    @Mock
    SysUserTenantRepository sysUserTenantRepository;
    @Mock
    SysUserRoleRepository sysUserRoleRepository;
    @Mock
    SysRoleRepository sysRoleRepository;
    @Mock
    SysTenantRepository sysTenantRepository;
    @Mock
    AuthService authService;

    WechatProperties props;
    TenantProperties tenantProps;
    AccountProperties accountProps;
    WechatOAuthService service;

    @BeforeEach
    void setUp() {
        props = new WechatProperties();
        props.setAppId("wx-mp");
        props.setAppSecret("mp-secret");
        props.setMpRedirectUri("https://bsdone.com/bs-ball/auth/wechat/callback");
        props.setWebAppId("wx-web");
        props.setWebAppSecret("web-secret");
        props.setWebRedirectUri("https://bsdone.com/bs-ball/auth/wechat/callback-web");
        tenantProps = new TenantProperties();
        tenantProps.setDefaultId(1L);
        accountProps = new AccountProperties();
        service = new WechatOAuthService(props, client, ticketRepository, wechatRepository,
                sysUserRepository, sysUserTenantRepository, sysUserRoleRepository, sysRoleRepository,
                sysTenantRepository, tenantProps, accountProps, authService);
        service.clock = Clock.fixed(Instant.parse("2026-12-27T08:00:00Z"), ZoneOffset.UTC);
    }

    private static SysWechatAuthTicket state(String ticket, String scene, String purpose, Long userId,
                                             LocalDateTime expiresAt, LocalDateTime usedAt) {
        SysWechatAuthTicket t = new SysWechatAuthTicket();
        t.setId(1L);
        t.setTicket(ticket);
        t.setTicketType("state");
        t.setScene(scene);
        t.setPurpose(purpose);
        t.setTenantId(1L);
        t.setUserId(userId);
        t.setExpiresAt(expiresAt);
        t.setUsedAt(usedAt);
        return t;
    }

    private static SysWechatAuthTicket registerTicket(String ticket) {
        SysWechatAuthTicket t = new SysWechatAuthTicket();
        t.setId(2L);
        t.setTicket(ticket);
        t.setTicketType("register");
        t.setScene("mp");
        t.setPurpose("register");
        t.setTenantId(1L);
        t.setUnionid("u-9");
        t.setOpenidMp("o-9");
        t.setNickname("球友");
        t.setAvatarUrl("https://img/9");
        t.setExpiresAt(NOW.plusMinutes(9));
        return t;
    }

    private static SysUser user(long id) {
        SysUser u = new SysUser();
        u.setId(id);
        u.setUsername("wxuser" + id);
        u.setStatus(1);
        return u;
    }

    private static WechatOAuthClient.OAuthTokenResult tokenOk(String openid, String unionid) {
        return new WechatOAuthClient.OAuthTokenResult(true, 0, "ok", "AT-1", openid, unionid, false);
    }

    private static WechatOAuthClient.OAuthUserInfoResult infoOk(String openid, String unionid) {
        return new WechatOAuthClient.OAuthUserInfoResult(true, 0, "ok", openid, unionid, "阿明", "https://img/a");
    }

    @Test
    @DisplayName("config：已配置返回 mp/web 可用与公开 webAppId；未配齐不暴露")
    void configFlags() {
        Map<String, Object> cfg = service.config();
        assertEquals(true, cfg.get("mpConfigured"));
        assertEquals(true, cfg.get("webConfigured"));
        assertEquals("wx-web", cfg.get("webAppId"));

        props.setWebAppSecret("");
        Map<String, Object> cfg2 = service.config();
        assertEquals(true, cfg2.get("mpConfigured"));
        assertEquals(false, cfg2.get("webConfigured"));
        assertEquals("", cfg2.get("webAppId"));
    }

    @Test
    @DisplayName("createLoginAuthorize(mp)：生成一次性 state 并返回网页授权参数")
    void authorizeMp() {
        Map<String, Object> res = service.createLoginAuthorize("mp", 1L);
        assertEquals("wx-mp", res.get("appId"));
        assertEquals("snsapi_userinfo", res.get("scope"));
        assertEquals("https://bsdone.com/bs-ball/auth/wechat/callback", res.get("redirectUri"));
        String state = (String) res.get("state");
        assertTrue(state.matches("[a-f0-9]{32}"));
        String url = (String) res.get("authorizeUrl");
        assertTrue(url.startsWith("https://open.weixin.qq.com/connect/oauth2/authorize?appid=wx-mp&redirect_uri="));
        assertTrue(url.contains("&state=" + state + "#wechat_redirect"));

        ArgumentCaptor<SysWechatAuthTicket> cap = ArgumentCaptor.forClass(SysWechatAuthTicket.class);
        verify(ticketRepository).save(cap.capture());
        SysWechatAuthTicket saved = cap.getValue();
        assertEquals(state, saved.getTicket());
        assertEquals("state", saved.getTicketType());
        assertEquals("mp", saved.getScene());
        assertEquals("login", saved.getPurpose());
        assertEquals(1L, saved.getTenantId());
        assertEquals(NOW.plusMinutes(10), saved.getExpiresAt());
        assertNull(saved.getUsedAt());
    }

    @Test
    @DisplayName("createLoginAuthorize(web)：返回网站应用扫码链接（snsapi_login）")
    void authorizeWeb() {
        Map<String, Object> res = service.createLoginAuthorize("web", 1L);
        assertEquals("wx-web", res.get("appId"));
        assertEquals("snsapi_login", res.get("scope"));
        String url = (String) res.get("authorizeUrl");
        assertTrue(url.startsWith("https://open.weixin.qq.com/connect/qrconnect?appid=wx-web&"));
        assertTrue(url.contains("&scope=snsapi_login&state=" + res.get("state") + "#wechat_redirect"));
    }

    @Test
    @DisplayName("createLoginAuthorize：非法场景 400；场景未配置 503")
    void authorizeValidation() {
        BusinessException badScene = assertThrows(BusinessException.class,
                () -> service.createLoginAuthorize("app", 1L));
        assertEquals(400, badScene.getCode());
        verifyNoInteractions(ticketRepository);

        props.setWebAppSecret("");
        BusinessException notCfg = assertThrows(BusinessException.class,
                () -> service.createLoginAuthorize("web", 1L));
        assertEquals(503, notCfg.getCode());
        verifyNoInteractions(ticketRepository);
    }

    @Test
    @DisplayName("login：unionid 命中已绑定账号 → 登录并回填 openid_mp/资料")
    void loginBoundByUnionid() {
        SysWechatAuthTicket st = state("state-1", "mp", "login", null, NOW.plusMinutes(5), null);
        when(ticketRepository.findByTicketAndTicketTypeAndDeletedAtIsNull("state-1", "state"))
                .thenReturn(Optional.of(st));
        when(client.fetchOAuthToken("wx-mp", "mp-secret", "code-1")).thenReturn(tokenOk("o-mp-1", "u-1"));
        when(client.fetchOAuthUserInfo("AT-1", "o-mp-1")).thenReturn(infoOk("o-mp-1", "u-1"));
        SysUserWechat binding = new SysUserWechat();
        binding.setId(5L);
        binding.setUserId(100L);
        binding.setUnionid("u-1");
        when(wechatRepository.findByUnionidAndDeletedAtIsNull("u-1")).thenReturn(Optional.of(binding));
        SysUser u = user(100L);
        when(sysUserRepository.findById(100L)).thenReturn(Optional.of(u));
        when(authService.loginWithoutPassword(u, 1L)).thenReturn(Map.of("token", "JWT", "user", Map.of("id", 100L)));

        Map<String, Object> res = service.login("mp", "code-1", "state-1");

        assertEquals("JWT", res.get("token"));
        assertEquals(NOW, st.getUsedAt());
        assertEquals("o-mp-1", binding.getOpenidMp());
        assertEquals("阿明", binding.getNickname());
        assertEquals("https://img/a", binding.getAvatarUrl());
        verify(wechatRepository).save(binding);
        verify(authService).loginWithoutPassword(u, 1L);
    }

    @Test
    @DisplayName("login：未绑定且开放注册 → 返回注册票据（不建号）")
    void loginUnboundReturnsRegisterTicket() {
        SysWechatAuthTicket st = state("state-2", "mp", "login", null, NOW.plusMinutes(5), null);
        when(ticketRepository.findByTicketAndTicketTypeAndDeletedAtIsNull("state-2", "state"))
                .thenReturn(Optional.of(st));
        when(client.fetchOAuthToken("wx-mp", "mp-secret", "code-2")).thenReturn(tokenOk("o-mp-2", "u-2"));
        when(client.fetchOAuthUserInfo("AT-1", "o-mp-2")).thenReturn(infoOk("o-mp-2", "u-2"));
        when(wechatRepository.findByUnionidAndDeletedAtIsNull("u-2")).thenReturn(Optional.empty());
        when(wechatRepository.findByOpenidMpAndDeletedAtIsNull("o-mp-2")).thenReturn(Optional.empty());

        Map<String, Object> res = service.login("mp", "code-2", "state-2");

        assertEquals(true, res.get("needRegister"));
        assertEquals("阿明", res.get("nickname"));
        assertEquals("https://img/a", res.get("avatarUrl"));
        String rt = (String) res.get("registerTicket");
        assertTrue(rt.matches("[a-f0-9]{32}"));

        ArgumentCaptor<SysWechatAuthTicket> cap = ArgumentCaptor.forClass(SysWechatAuthTicket.class);
        verify(ticketRepository, times(2)).save(cap.capture());
        List<SysWechatAuthTicket> saved = cap.getAllValues();
        SysWechatAuthTicket ticket = saved.stream().filter(x -> "register".equals(x.getTicketType())).findFirst().orElseThrow();
        assertEquals(rt, ticket.getTicket());
        assertEquals("mp", ticket.getScene());
        assertEquals("register", ticket.getPurpose());
        assertEquals(1L, ticket.getTenantId());
        assertEquals("u-2", ticket.getUnionid());
        assertEquals("o-mp-2", ticket.getOpenidMp());
        assertNull(ticket.getOpenidWeb());
        assertEquals("阿明", ticket.getNickname());
        assertEquals("https://img/a", ticket.getAvatarUrl());
        assertEquals(NOW.plusMinutes(10), ticket.getExpiresAt());
        verifyNoInteractions(sysUserRepository);
    }

    @Test
    @DisplayName("login：未绑定且自助注册关闭 → 403，不签发注册票据")
    void loginUnboundRegisterDisabled() {
        accountProps.setRegisterEnabled(false);
        SysWechatAuthTicket st = state("state-3", "mp", "login", null, NOW.plusMinutes(5), null);
        when(ticketRepository.findByTicketAndTicketTypeAndDeletedAtIsNull("state-3", "state"))
                .thenReturn(Optional.of(st));
        when(client.fetchOAuthToken("wx-mp", "mp-secret", "code-3")).thenReturn(tokenOk("o-mp-3", "u-3"));
        when(client.fetchOAuthUserInfo("AT-1", "o-mp-3")).thenReturn(infoOk("o-mp-3", "u-3"));
        when(wechatRepository.findByUnionidAndDeletedAtIsNull("u-3")).thenReturn(Optional.empty());
        when(wechatRepository.findByOpenidMpAndDeletedAtIsNull("o-mp-3")).thenReturn(Optional.empty());

        BusinessException ex = assertThrows(BusinessException.class,
                () -> service.login("mp", "code-3", "state-3"));
        assertEquals(403, ex.getCode());
        ArgumentCaptor<SysWechatAuthTicket> cap = ArgumentCaptor.forClass(SysWechatAuthTicket.class);
        verify(ticketRepository).save(cap.capture());
        assertTrue(cap.getAllValues().stream().noneMatch(x -> "register".equals(x.getTicketType())));
    }

    @Test
    @DisplayName("login：无 unionid（服务号未绑开放平台）按 openid_mp 兜底识别")
    void loginFallsBackToOpenidWhenNoUnionid() {
        SysWechatAuthTicket st = state("state-4", "mp", "login", null, NOW.plusMinutes(5), null);
        when(ticketRepository.findByTicketAndTicketTypeAndDeletedAtIsNull("state-4", "state"))
                .thenReturn(Optional.of(st));
        when(client.fetchOAuthToken("wx-mp", "mp-secret", "code-4")).thenReturn(tokenOk("o-mp-4", ""));
        when(client.fetchOAuthUserInfo("AT-1", "o-mp-4")).thenReturn(
                new WechatOAuthClient.OAuthUserInfoResult(true, 0, "ok", "o-mp-4", "", "阿明", ""));
        SysUserWechat binding = new SysUserWechat();
        binding.setId(6L);
        binding.setUserId(101L);
        binding.setOpenidMp("o-mp-4");
        when(wechatRepository.findByOpenidMpAndDeletedAtIsNull("o-mp-4")).thenReturn(Optional.of(binding));
        SysUser u = user(101L);
        when(sysUserRepository.findById(101L)).thenReturn(Optional.of(u));
        when(authService.loginWithoutPassword(u, 1L)).thenReturn(Map.of("token", "JWT2"));

        Map<String, Object> res = service.login("mp", "code-4", "state-4");

        assertEquals("JWT2", res.get("token"));
        verify(wechatRepository, never()).findByUnionidAndDeletedAtIsNull(anyString());
    }

    @Test
    @DisplayName("login：快照页虚拟账号被拒绝，不拉取用户信息、不消费 state")
    void loginRejectsSnapshotUser() {
        when(client.fetchOAuthToken("wx-mp", "mp-secret", "code-5")).thenReturn(
                new WechatOAuthClient.OAuthTokenResult(true, 0, "ok", "AT", "o-snap", "", true));

        BusinessException ex = assertThrows(BusinessException.class,
                () -> service.login("mp", "code-5", "state-5"));
        assertEquals(400, ex.getCode());
        verify(client, never()).fetchOAuthUserInfo(anyString(), anyString());
        verifyNoInteractions(ticketRepository);
    }

    @Test
    @DisplayName("login：state 已用/过期/场景不符 → 400 且不消费 state")
    void loginRejectsInvalidState() {
        when(client.fetchOAuthToken("wx-mp", "mp-secret", "code")).thenReturn(tokenOk("o", "u"));
        when(client.fetchOAuthUserInfo("AT-1", "o")).thenReturn(infoOk("o", "u"));

        SysWechatAuthTicket used = state("s-used", "mp", "login", null, NOW.plusMinutes(5), NOW.minusMinutes(1));
        when(ticketRepository.findByTicketAndTicketTypeAndDeletedAtIsNull("s-used", "state"))
                .thenReturn(Optional.of(used));
        assertEquals(400, assertThrows(BusinessException.class,
                () -> service.login("mp", "code", "s-used")).getCode());

        SysWechatAuthTicket expired = state("s-exp", "mp", "login", null, NOW.minusMinutes(1), null);
        when(ticketRepository.findByTicketAndTicketTypeAndDeletedAtIsNull("s-exp", "state"))
                .thenReturn(Optional.of(expired));
        assertEquals(400, assertThrows(BusinessException.class,
                () -> service.login("mp", "code", "s-exp")).getCode());

        SysWechatAuthTicket wrongScene = state("s-scene", "web", "login", null, NOW.plusMinutes(5), null);
        when(ticketRepository.findByTicketAndTicketTypeAndDeletedAtIsNull("s-scene", "state"))
                .thenReturn(Optional.of(wrongScene));
        assertEquals(400, assertThrows(BusinessException.class,
                () -> service.login("mp", "code", "s-scene")).getCode());

        when(ticketRepository.findByTicketAndTicketTypeAndDeletedAtIsNull("s-missing", "state"))
                .thenReturn(Optional.empty());
        assertEquals(400, assertThrows(BusinessException.class,
                () -> service.login("mp", "code", "s-missing")).getCode());
        verify(ticketRepository, never()).save(any());
        verifyNoInteractions(wechatRepository, sysUserRepository);
    }

    @Test
    @DisplayName("login：code 无效/传输失败 → 400/502，且报错不带凭证、不消费 state")
    void loginExchangeErrors() {
        when(client.fetchOAuthToken("wx-mp", "mp-secret", "bad-code")).thenReturn(
                new WechatOAuthClient.OAuthTokenResult(false, 40029, "invalid code", "", "", "", false));

        BusinessException ex = assertThrows(BusinessException.class,
                () -> service.login("mp", "bad-code", "s-err"));
        assertEquals(400, ex.getCode());
        verify(client, never()).fetchOAuthUserInfo(anyString(), anyString());

        when(client.fetchOAuthToken("wx-mp", "mp-secret", "boom"))
                .thenThrow(new RuntimeException("https://api.weixin.qq.com/...secret=mp-secret"));
        BusinessException ex2 = assertThrows(BusinessException.class,
                () -> service.login("mp", "boom", "s-err2"));
        assertEquals(502, ex2.getCode());
        assertFalse(ex2.getMessage().contains("mp-secret"));
        verifyNoInteractions(ticketRepository, wechatRepository, sysUserRepository);
    }

    @Test
    @DisplayName("login：unionid 命中的绑定缺 openid_mp 但该 openid 已被其他绑定占用 → 400（不撞唯一索引 500）")
    void loginRejectsOpenidOwnedByAnotherBinding() {
        SysWechatAuthTicket st = state("state-h1", "mp", "login", null, NOW.plusMinutes(5), null);
        when(ticketRepository.findByTicketAndTicketTypeAndDeletedAtIsNull("state-h1", "state"))
                .thenReturn(Optional.of(st));
        when(client.fetchOAuthToken("wx-mp", "mp-secret", "code-h1")).thenReturn(tokenOk("o-mp-x", "u-x"));
        when(client.fetchOAuthUserInfo("AT-1", "o-mp-x")).thenReturn(infoOk("o-mp-x", "u-x"));
        SysUserWechat bindingB = new SysUserWechat();
        bindingB.setId(9L);
        bindingB.setUserId(100L);
        bindingB.setUnionid("u-x");
        when(wechatRepository.findByUnionidAndDeletedAtIsNull("u-x")).thenReturn(Optional.of(bindingB));
        SysUserWechat bindingA = new SysUserWechat();
        bindingA.setId(10L);
        bindingA.setUserId(200L);
        bindingA.setOpenidMp("o-mp-x");
        when(wechatRepository.findByOpenidMpAndDeletedAtIsNull("o-mp-x")).thenReturn(Optional.of(bindingA));

        BusinessException ex = assertThrows(BusinessException.class,
                () -> service.login("mp", "code-h1", "state-h1"));

        assertEquals(400, ex.getCode());
        assertNull(bindingB.getOpenidMp());
        verify(wechatRepository, never()).save(any());
    }

    @Test
    @DisplayName("register：有效票据 + 同意协议 → 建号、绑租户/默认角色、写绑定并登录")
    void registerCreatesAccount() {
        SysWechatAuthTicket ticket = registerTicket("rt-1");
        when(ticketRepository.findByTicketAndTicketTypeAndDeletedAtIsNull("rt-1", "register"))
                .thenReturn(Optional.of(ticket));
        when(wechatRepository.findByUnionidAndDeletedAtIsNull("u-9")).thenReturn(Optional.empty());
        SysTenant tenant = new SysTenant();
        tenant.setId(1L);
        tenant.setStatus(1);
        when(sysTenantRepository.findById(1L)).thenReturn(Optional.of(tenant));
        when(sysUserRepository.findByUsernameAndDeletedAtIsNull(anyString())).thenReturn(Optional.empty());
        when(sysUserRepository.save(any(SysUser.class))).thenAnswer(inv -> {
            SysUser u = inv.getArgument(0);
            u.setId(100L);
            return u;
        });
        when(sysRoleRepository.findByTenantIdIsNullAndCode("member")).thenReturn(Optional.empty());
        SysRole role = new SysRole();
        role.setId(7L);
        role.setCode("member");
        when(sysRoleRepository.findByTenantIdAndCode(1L, "member")).thenReturn(Optional.of(role));
        when(authService.loginWithoutPassword(any(SysUser.class), eq(1L)))
                .thenReturn(Map.of("token", "JWT-NEW", "user", Map.of("id", 100L)));

        Map<String, Object> res = service.register("rt-1", true, true);

        assertEquals("JWT-NEW", res.get("token"));
        ArgumentCaptor<SysUser> userCap = ArgumentCaptor.forClass(SysUser.class);
        verify(sysUserRepository).save(userCap.capture());
        SysUser savedUser = userCap.getValue();
        assertTrue(savedUser.getUsername().matches("wx[a-z0-9]{6,14}"));
        assertEquals("球友", savedUser.getNickname());
        assertEquals("https://img/9", savedUser.getAvatar());
        assertEquals("wechat", savedUser.getRegisterSource());
        assertEquals(1, savedUser.getStatus());
        assertNull(savedUser.getPhone());
        assertEquals(NOW, savedUser.getTermsAcceptedAt());
        assertEquals(NOW, savedUser.getPrivacyAcceptedAt());
        assertTrue(PasswordEncoder.isEncoded(savedUser.getPassword()));

        ArgumentCaptor<SysUserTenant> utCap = ArgumentCaptor.forClass(SysUserTenant.class);
        verify(sysUserTenantRepository).save(utCap.capture());
        assertEquals(100L, utCap.getValue().getUserId());
        assertEquals(1L, utCap.getValue().getTenantId());

        ArgumentCaptor<SysUserRole> urCap = ArgumentCaptor.forClass(SysUserRole.class);
        verify(sysUserRoleRepository).save(urCap.capture());
        assertEquals(100L, urCap.getValue().getUserId());
        assertEquals(7L, urCap.getValue().getRoleId());

        ArgumentCaptor<SysUserWechat> wxCap = ArgumentCaptor.forClass(SysUserWechat.class);
        verify(wechatRepository).save(wxCap.capture());
        SysUserWechat binding = wxCap.getValue();
        assertEquals(100L, binding.getUserId());
        assertEquals("u-9", binding.getUnionid());
        assertEquals("o-9", binding.getOpenidMp());
        assertNull(binding.getOpenidWeb());
        assertEquals("球友", binding.getNickname());
        assertEquals("https://img/9", binding.getAvatarUrl());
        assertEquals(NOW, binding.getBoundAt());
        assertEquals(NOW, ticket.getUsedAt());
    }

    @Test
    @DisplayName("register：未同意协议 → 400 且不消耗票据")
    void registerRequiresConsent() {
        BusinessException ex = assertThrows(BusinessException.class,
                () -> service.register("rt-1", false, true));
        assertEquals(400, ex.getCode());
        verifyNoInteractions(ticketRepository, client, sysUserRepository);
    }

    @Test
    @DisplayName("register：票据不存在/已用/过期 → 400")
    void registerRejectsInvalidTicket() {
        when(ticketRepository.findByTicketAndTicketTypeAndDeletedAtIsNull("rt-missing", "register"))
                .thenReturn(Optional.empty());
        assertEquals(400, assertThrows(BusinessException.class,
                () -> service.register("rt-missing", true, true)).getCode());

        SysWechatAuthTicket used = registerTicket("rt-used");
        used.setUsedAt(NOW.minusMinutes(1));
        when(ticketRepository.findByTicketAndTicketTypeAndDeletedAtIsNull("rt-used", "register"))
                .thenReturn(Optional.of(used));
        assertEquals(400, assertThrows(BusinessException.class,
                () -> service.register("rt-used", true, true)).getCode());

        SysWechatAuthTicket expired = registerTicket("rt-exp");
        expired.setExpiresAt(NOW.minusSeconds(1));
        when(ticketRepository.findByTicketAndTicketTypeAndDeletedAtIsNull("rt-exp", "register"))
                .thenReturn(Optional.of(expired));
        assertEquals(400, assertThrows(BusinessException.class,
                () -> service.register("rt-exp", true, true)).getCode());
        verifyNoInteractions(client, sysUserRepository);
    }

    @Test
    @DisplayName("register：并发/重放时该微信已绑定 → 直接登录既有账号，不重复建号")
    void registerLogsInExistingWhenAlreadyBound() {
        SysWechatAuthTicket ticket = registerTicket("rt-1");
        when(ticketRepository.findByTicketAndTicketTypeAndDeletedAtIsNull("rt-1", "register"))
                .thenReturn(Optional.of(ticket));
        SysUserWechat existing = new SysUserWechat();
        existing.setUserId(88L);
        existing.setUnionid("u-9");
        when(wechatRepository.findByUnionidAndDeletedAtIsNull("u-9")).thenReturn(Optional.of(existing));
        SysUser u = user(88L);
        when(sysUserRepository.findById(88L)).thenReturn(Optional.of(u));
        when(authService.loginWithoutPassword(u, 1L)).thenReturn(Map.of("token", "JWT-EXIST"));

        Map<String, Object> res = service.register("rt-1", true, true);

        assertEquals("JWT-EXIST", res.get("token"));
        verify(sysUserRepository, never()).save(any());
        verify(wechatRepository, never()).save(any());
    }

    @Test
    @DisplayName("register：自助注册关闭 → 403")
    void registerDisabled() {
        accountProps.setRegisterEnabled(false);
        SysWechatAuthTicket ticket = registerTicket("rt-1");
        when(ticketRepository.findByTicketAndTicketTypeAndDeletedAtIsNull("rt-1", "register"))
                .thenReturn(Optional.of(ticket));
        when(wechatRepository.findByUnionidAndDeletedAtIsNull("u-9")).thenReturn(Optional.empty());

        BusinessException ex = assertThrows(BusinessException.class,
                () -> service.register("rt-1", true, true));
        assertEquals(403, ex.getCode());
        verify(sysUserRepository, never()).save(any());
    }

    @Test
    @DisplayName("register：租户无效或停用 → 400，不建号")
    void registerRejectsInvalidTenant() {
        SysWechatAuthTicket ticket = registerTicket("rt-1");
        when(ticketRepository.findByTicketAndTicketTypeAndDeletedAtIsNull("rt-1", "register"))
                .thenReturn(Optional.of(ticket));
        when(wechatRepository.findByUnionidAndDeletedAtIsNull("u-9")).thenReturn(Optional.empty());
        when(sysTenantRepository.findById(1L)).thenReturn(Optional.empty());

        BusinessException ex = assertThrows(BusinessException.class,
                () -> service.register("rt-1", true, true));
        assertEquals(400, ex.getCode());
        verify(sysUserRepository, never()).save(any());
    }

    @Test
    @DisplayName("register：微信昵称超长/为空时裁剪兜底")
    void registerSanitizesNickname() {
        SysWechatAuthTicket ticket = registerTicket("rt-1");
        ticket.setNickname("  ");
        when(ticketRepository.findByTicketAndTicketTypeAndDeletedAtIsNull("rt-1", "register"))
                .thenReturn(Optional.of(ticket));
        when(wechatRepository.findByUnionidAndDeletedAtIsNull("u-9")).thenReturn(Optional.empty());
        SysTenant tenant = new SysTenant();
        tenant.setId(1L);
        tenant.setStatus(1);
        when(sysTenantRepository.findById(1L)).thenReturn(Optional.of(tenant));
        when(sysUserRepository.findByUsernameAndDeletedAtIsNull(anyString())).thenReturn(Optional.empty());
        when(sysUserRepository.save(any(SysUser.class))).thenAnswer(inv -> {
            SysUser u = inv.getArgument(0);
            u.setId(101L);
            return u;
        });
        when(sysRoleRepository.findByTenantIdIsNullAndCode("member")).thenReturn(Optional.empty());
        when(sysRoleRepository.findByTenantIdAndCode(1L, "member")).thenReturn(Optional.empty());
        when(authService.loginWithoutPassword(any(SysUser.class), eq(1L))).thenReturn(Map.of("token", "T"));

        service.register("rt-1", true, true);

        ArgumentCaptor<SysUser> userCap = ArgumentCaptor.forClass(SysUser.class);
        verify(sysUserRepository).save(userCap.capture());
        assertNotNull(userCap.getValue().getNickname());
        assertFalse(userCap.getValue().getNickname().isBlank());
        assertTrue(userCap.getValue().getNickname().codePointCount(0, userCap.getValue().getNickname().length()) <= 30);
    }

    @Test
    @DisplayName("register：超长微信头像写入 sys_user.avatar 时按 255 截断（绑定表保留至 500）")
    void registerTruncatesAvatarForSysUser() {
        SysWechatAuthTicket ticket = registerTicket("rt-long");
        String longAvatar = "https://img/" + "a".repeat(400);
        ticket.setAvatarUrl(longAvatar);
        when(ticketRepository.findByTicketAndTicketTypeAndDeletedAtIsNull("rt-long", "register"))
                .thenReturn(Optional.of(ticket));
        when(wechatRepository.findByUnionidAndDeletedAtIsNull("u-9")).thenReturn(Optional.empty());
        SysTenant tenant = new SysTenant();
        tenant.setId(1L);
        tenant.setStatus(1);
        when(sysTenantRepository.findById(1L)).thenReturn(Optional.of(tenant));
        when(sysUserRepository.save(any(SysUser.class))).thenAnswer(inv -> {
            SysUser u = inv.getArgument(0);
            u.setId(102L);
            return u;
        });
        when(authService.loginWithoutPassword(any(SysUser.class), eq(1L))).thenReturn(Map.of("token", "T"));

        service.register("rt-long", true, true);

        ArgumentCaptor<SysUser> userCap = ArgumentCaptor.forClass(SysUser.class);
        verify(sysUserRepository).save(userCap.capture());
        assertNotNull(userCap.getValue().getAvatar());
        assertTrue(userCap.getValue().getAvatar().length() <= 255);
        ArgumentCaptor<SysUserWechat> wxCap = ArgumentCaptor.forClass(SysUserWechat.class);
        verify(wechatRepository).save(wxCap.capture());
        assertEquals(longAvatar, wxCap.getValue().getAvatarUrl());
    }

    @Test
    @DisplayName("cleanupExpiredTickets：清理 1 天前过期的票据")
    void cleanupExpiredTickets() {
        service.cleanupExpiredTickets();
        verify(ticketRepository).deleteExpiredBefore(NOW.minusDays(1));
    }
}
