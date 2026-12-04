package com.bsball.model.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import org.hibernate.annotations.Comment;

/**
 * 赛事个人奖项人工选择行（Issue #307）：仅保存主办方对奖项的人工调整结果。
 * <p>语义：某奖项（某守位）存在行 = 以人工选择为准；无行 = 使用系统推荐。系统推荐不落库。
 * 同一赛事同一奖项同一位置至多一行（唯一约束 {@code (event_id, award_type, position)}）。
 * 非位置类奖项（MVP/最佳投手）的 position 存空串。
 */
@Entity
@Table(name = "bs_event_award",
        uniqueConstraints = {@UniqueConstraint(columnNames = {"event_id", "award_type", "position"})})
@Comment(value = "赛事个人奖项人工选择行")
public class EventAward
extends BaseEntity {
    @Comment(value = "租户ID")
    @Column(nullable = false)
    private Long tenantId;
    @Comment(value = "赛事ID（bs_event.id，逻辑关联）")
    @Column(nullable = false)
    private Long eventId;
    @Comment(value = "奖项类型：MVP/BEST_PITCHER/GOLD_GLOVE/SILVER_SLUGGER")
    @Column(nullable = false, length = 32)
    private String awardType;
    @Comment(value = "位置类奖项的守位代码；MVP/最佳投手为空串")
    @Column(nullable = false, length = 8)
    private String position = "";
    @Comment(value = "球员ID（bs_player.id，逻辑关联）")
    @Column(nullable = false)
    private Long playerId;
    @Comment(value = "球员赛事归属球队ID（保存时快照，可空）")
    private Long teamId;

    public Long getTenantId() {
        return this.tenantId;
    }

    public Long getEventId() {
        return this.eventId;
    }

    public String getAwardType() {
        return this.awardType;
    }

    public String getPosition() {
        return this.position;
    }

    public Long getPlayerId() {
        return this.playerId;
    }

    public Long getTeamId() {
        return this.teamId;
    }

    public void setTenantId(Long tenantId) {
        this.tenantId = tenantId;
    }

    public void setEventId(Long eventId) {
        this.eventId = eventId;
    }

    public void setAwardType(String awardType) {
        this.awardType = awardType;
    }

    public void setPosition(String position) {
        this.position = position;
    }

    public void setPlayerId(Long playerId) {
        this.playerId = playerId;
    }

    public void setTeamId(Long teamId) {
        this.teamId = teamId;
    }
}
