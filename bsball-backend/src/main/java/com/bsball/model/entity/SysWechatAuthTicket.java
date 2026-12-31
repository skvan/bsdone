package com.bsball.model.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import org.hibernate.annotations.Comment;

import java.time.LocalDateTime;

/**
 * 微信 OAuth 一次性票据（Issue #848）：授权 state（登录/绑定场景）与首次注册票据。
 * <p>均带过期时间与使用时间（一次性消费），由服务层校验；软删列随 BaseEntity 保留。
 */
@Entity
@Table(name = "sys_wechat_auth_ticket")
@Comment(value = "微信 OAuth 一次性票据（state / 注册票据）")
public class SysWechatAuthTicket
extends BaseEntity {
    @Comment(value = "票据值（随机 32 位十六进制）")
    @Column(nullable = false, length = 64)
    private String ticket;
    @Comment(value = "票据类型：state=授权状态 / register=首次注册票据")
    @Column(nullable = false, length = 16)
    private String ticketType;
    @Comment(value = "授权场景：mp=服务号网页授权 / web=网站应用扫码")
    @Column(nullable = false, length = 16)
    private String scene;
    @Comment(value = "用途：login=登录 / bind=绑定 / register=注册")
    @Column(nullable = false, length = 16)
    private String purpose;
    @Comment(value = "租户ID（登录/注册归属租户）")
    private Long tenantId;
    @Comment(value = "发起绑定的用户ID（bind 场景）")
    private Long userId;
    @Comment(value = "微信 UnionID（注册票据携带）")
    @Column(length = 64)
    private String unionid;
    @Comment(value = "服务号网页授权 OpenID（注册票据携带）")
    @Column(length = 64)
    private String openidMp;
    @Comment(value = "网站应用扫码 OpenID（注册票据携带）")
    @Column(length = 64)
    private String openidWeb;
    @Comment(value = "微信昵称（注册票据携带）")
    @Column(length = 128)
    private String nickname;
    @Comment(value = "微信头像 URL（注册票据携带）")
    @Column(length = 512)
    private String avatarUrl;
    @Comment(value = "过期时间")
    @Column(nullable = false)
    private LocalDateTime expiresAt;
    @Comment(value = "使用时间")
    private LocalDateTime usedAt;

    public String getTicket() {
        return this.ticket;
    }

    public String getTicketType() {
        return this.ticketType;
    }

    public String getScene() {
        return this.scene;
    }

    public String getPurpose() {
        return this.purpose;
    }

    public Long getTenantId() {
        return this.tenantId;
    }

    public Long getUserId() {
        return this.userId;
    }

    public String getUnionid() {
        return this.unionid;
    }

    public String getOpenidMp() {
        return this.openidMp;
    }

    public String getOpenidWeb() {
        return this.openidWeb;
    }

    public String getNickname() {
        return this.nickname;
    }

    public String getAvatarUrl() {
        return this.avatarUrl;
    }

    public LocalDateTime getExpiresAt() {
        return this.expiresAt;
    }

    public LocalDateTime getUsedAt() {
        return this.usedAt;
    }

    public void setTicket(String ticket) {
        this.ticket = ticket;
    }

    public void setTicketType(String ticketType) {
        this.ticketType = ticketType;
    }

    public void setScene(String scene) {
        this.scene = scene;
    }

    public void setPurpose(String purpose) {
        this.purpose = purpose;
    }

    public void setTenantId(Long tenantId) {
        this.tenantId = tenantId;
    }

    public void setUserId(Long userId) {
        this.userId = userId;
    }

    public void setUnionid(String unionid) {
        this.unionid = unionid;
    }

    public void setOpenidMp(String openidMp) {
        this.openidMp = openidMp;
    }

    public void setOpenidWeb(String openidWeb) {
        this.openidWeb = openidWeb;
    }

    public void setNickname(String nickname) {
        this.nickname = nickname;
    }

    public void setAvatarUrl(String avatarUrl) {
        this.avatarUrl = avatarUrl;
    }

    public void setExpiresAt(LocalDateTime expiresAt) {
        this.expiresAt = expiresAt;
    }

    public void setUsedAt(LocalDateTime usedAt) {
        this.usedAt = usedAt;
    }
}
