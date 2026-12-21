package com.bsball.repository;

import com.bsball.model.entity.ClubhouseAbilitySnapshot;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ClubhouseAbilitySnapshotRepository
        extends JpaRepository<ClubhouseAbilitySnapshot, Long> {

    Optional<ClubhouseAbilitySnapshot> findFirstByTenantIdAndGameModeAndLeagueIdAndQuarterAndDeletedAtIsNull(
            Long tenantId, String gameMode, Long leagueId, String quarter);
}
