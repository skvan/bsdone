package com.bsball.model.dto;

/**
 * 快录新建私人比赛请求体（POST /game/private）。
 * <ul>
 *   <li>{@code ownerTeamId}：归属球队（创建方/可写方），可空；缺省时沿用 {@code homeTeamId}（兼容旧客户端），
 *       必须为主队或客队之一；私人赛事按归属球队 lazy 创建（owner_team_id）。</li>
 *   <li>{@code homeTeamId} / {@code awayTeamId}：真实主客队（主队＝后攻，客队＝先攻），必填、互异、本租户未软删。</li>
 *   <li>{@code gameTime} / {@code gameday} / {@code venue} / {@code stadiumId}：可选；gameday 缺省由 gameTime 前 10 字符派生。</li>
 * </ul>
 */
public class PrivateGameCreateDTO {

    /** 归属球队（创建方/可写方）；缺省= homeTeamId；须为主队或客队之一。 */
    private Long ownerTeamId;
    /** 主队（后攻）。 */
    private Long homeTeamId;
    /** 客队（先攻）。 */
    private Long awayTeamId;
    /** 比赛时间（yyyy-MM-dd HH:mm:ss，可选）。 */
    private String gameTime;
    /** 比赛日（yyyy-MM-dd，可选；缺省由 gameTime 派生）。 */
    private String gameday;
    /** 比赛场地（可选）。 */
    private String venue;
    /** 球场 ID（可选）。 */
    private Long stadiumId;

    public Long getOwnerTeamId() {
        return this.ownerTeamId;
    }

    public void setOwnerTeamId(Long ownerTeamId) {
        this.ownerTeamId = ownerTeamId;
    }

    public Long getHomeTeamId() {
        return this.homeTeamId;
    }

    public void setHomeTeamId(Long homeTeamId) {
        this.homeTeamId = homeTeamId;
    }

    public Long getAwayTeamId() {
        return this.awayTeamId;
    }

    public void setAwayTeamId(Long awayTeamId) {
        this.awayTeamId = awayTeamId;
    }

    public String getGameTime() {
        return this.gameTime;
    }

    public void setGameTime(String gameTime) {
        this.gameTime = gameTime;
    }

    public String getGameday() {
        return this.gameday;
    }

    public void setGameday(String gameday) {
        this.gameday = gameday;
    }

    public String getVenue() {
        return this.venue;
    }

    public void setVenue(String venue) {
        this.venue = venue;
    }

    public Long getStadiumId() {
        return this.stadiumId;
    }

    public void setStadiumId(Long stadiumId) {
        this.stadiumId = stadiumId;
    }
}
