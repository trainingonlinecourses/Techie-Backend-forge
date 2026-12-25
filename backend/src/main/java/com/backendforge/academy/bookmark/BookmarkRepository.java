package com.backendforge.academy.bookmark;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface BookmarkRepository extends JpaRepository<Bookmark, Long> {

    List<Bookmark> findByUserIdOrderByUpdatedAtDesc(Long userId);

    Optional<Bookmark> findByUserIdAndLessonId(Long userId, String lessonId);

    void deleteByUserIdAndLessonId(Long userId, String lessonId);
}
