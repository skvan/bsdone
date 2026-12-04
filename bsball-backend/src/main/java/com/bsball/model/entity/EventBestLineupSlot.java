package com.bsball.model.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import org.hibernate.annotations.Comment;

/**
 * 赛事最佳阵容人工调整行（Issue #307）：仅保存主办方逐位置替换的结果。
 * <p>语义：某位置存在行 = 以人工选择为准；无行 = 使用系统推荐。系统推荐不落库。
 * 同一赛事同一位置至多一行（唯一约束 {@code (event_id, position)}）；软删列随 BaseEntity 保留。
 */
@Entity
@Table(name = "bs_event_best_lineup_slot",
        uniqueConstraints = {@UniqueConstraint(columnNames = {"event_id", "position"})})
@Comment(value = "赛事最佳阵容人工调整行")
public class EventBestLineupSlot
extends BaseEntity {
    @Comment(value = "租户ID")
    @Column(nullable = false)
    private Long tenantId;
    @Comment(value = "赛事ID（bs_event.id，逻辑关联）")
    @Column(nullable = false)
    private Long eventId;
    @Comment(value = "守位代码：C/P/1B/2B/3B/SS/LF/CF/RF/DH（垒球另含 XF）")
    @Column(nullable = false, length = 8)
    private String position;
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
