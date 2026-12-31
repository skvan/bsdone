package com.bsball.model.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import org.hibernate.annotations.Comment;

import java.time.LocalDateTime;

/**
 * 用户微信绑定（Issue #848）：一个用户至多一条有效绑定；同一微信（unionid 或各端 openid）仅能绑定一个账号。
 * <p>部分唯一索引由迁移维护（软删后允许重新绑定）。
 */
@Entity
@Table(name = "sys_user_wechat")
@Comment(value = "用户微信绑定")
public class SysUserWechat
extends BaseEntity {
    @Comment(value = "用户ID（sys_user.id）")
    @Column(nullable = false)
    private Long userId;
    @Comment(value = "微信开放平台 UnionID（服务号绑定开放平台后可得，跨公众号/网站应用统一）")
    @Column(length = 64)
    private String unionid;
    @Comment(value = "服务号网页授权 OpenID")
    @Column(length = 64)
    private String openidMp;
    @Comment(value = "网站应用扫码登录 OpenID")
    @Column(length = 64)
    private String openidWeb;
    @Comment(value = "微信昵称快照")
    @Column(length = 128)
    private String nickname;
    @Comment(value = "微信头像 URL 快照")
    @Column(length = 512)
    private String avatarUrl;
    @Comment(value = "绑定时间")
    private LocalDateTime boundAt;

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

    public LocalDateTime getBoundAt() {
        return this.boundAt;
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

    public void setBoundAt(LocalDateTime boundAt) {
        this.boundAt = boundAt;
    }
}
