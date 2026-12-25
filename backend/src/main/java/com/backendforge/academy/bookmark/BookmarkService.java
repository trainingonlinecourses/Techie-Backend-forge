package com.backendforge.academy.bookmark;

import com.backendforge.academy.common.NotFoundException;
import com.backendforge.academy.content.Lesson;
import com.backendforge.academy.content.LessonRepository;
import com.backendforge.academy.content.Module;
import com.backendforge.academy.content.ModuleRepository;
import com.backendforge.academy.user.User;
import com.backendforge.academy.user.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Collectors;

/** Per-user bookmarks and private notes. Data is private to its owner. */
@Service
public class BookmarkService {

    private final BookmarkRepository bookmarks;
    private final LessonRepository lessons;
    private final ModuleRepository modules;
    private final UserRepository users;

    public BookmarkService(BookmarkRepository bookmarks, LessonRepository lessons,
                           ModuleRepository modules, UserRepository users) {
        this.bookmarks = bookmarks;
        this.lessons = lessons;
        this.modules = modules;
        this.users = users;
    }

    /** Bookmark with the lesson metadata the list page shows. */
    public record BookmarkDto(String lessonId, String title, String summary, String moduleId,
                              String moduleTitle, int order, int minutes, String note,
                              String createdAt, String updatedAt) {}

    public List<BookmarkDto> list(Long userId) {
        Map<String, String> moduleTitles = modules.findAll().stream()
                .collect(Collectors.toMap(Module::getId, Module::getTitle));
        return bookmarks.findByUserIdOrderByUpdatedAtDesc(userId).stream()
                .map(b -> lessons.findById(b.getLessonId())
                        .map(l -> toDto(b, l, moduleTitles.get(l.getModuleId())))
                        .orElse(null)) // lesson no longer exists — hide the stale row
                .filter(Objects::nonNull)
                .toList();
    }

    public BookmarkDto get(Long userId, String lessonId) {
        Bookmark b = bookmarks.findByUserIdAndLessonId(userId, lessonId)
                .orElseThrow(() -> new NotFoundException("No bookmark for lesson: " + lessonId));
        return toDto(b, lesson(lessonId));
    }

    /**
     * Add or update the bookmark for a lesson. A null note keeps the current
     * note; a string (empty allowed) replaces it. The note is trimmed and capped.
     */
    @Transactional
    public BookmarkDto save(Long userId, String lessonId, String note) {
        Lesson l = lesson(lessonId);
        Bookmark b = bookmarks.findByUserIdAndLessonId(userId, lessonId).orElse(null);
        if (b == null) {
            User user = users.findById(userId)
                    .orElseThrow(() -> new NotFoundException("User not found: " + userId));
            b = new Bookmark();
            b.setUser(user);
            b.setLessonId(lessonId);
        }
        if (note != null) {
            String clean = note.trim();
            if (clean.length() > Bookmark.MAX_NOTE_LENGTH) {
                clean = clean.substring(0, Bookmark.MAX_NOTE_LENGTH);
            }
            b.setNote(clean);
        }
        b.setUpdatedAt(Instant.now());
        Bookmark saved = bookmarks.save(b);
        String moduleTitle = modules.findById(l.getModuleId()).map(Module::getTitle).orElse(null);
        return toDto(saved, l, moduleTitle);
    }

    @Transactional
    public void delete(Long userId, String lessonId) {
        bookmarks.deleteByUserIdAndLessonId(userId, lessonId);
    }

    private Lesson lesson(String lessonId) {
        return lessons.findById(lessonId)
                .orElseThrow(() -> new NotFoundException("Lesson not found: " + lessonId));
    }

    private BookmarkDto toDto(Bookmark b, Lesson l) {
        String moduleTitle = modules.findById(l.getModuleId()).map(Module::getTitle).orElse(null);
        return toDto(b, l, moduleTitle);
    }

    private BookmarkDto toDto(Bookmark b, Lesson l, String moduleTitle) {
        return new BookmarkDto(l.getId(), l.getTitle(), l.getSummary(), l.getModuleId(),
                moduleTitle, l.getOrderIndex(), l.getMinutes(), b.getNote(),
                b.getCreatedAt().toString(), b.getUpdatedAt().toString());
    }
}
