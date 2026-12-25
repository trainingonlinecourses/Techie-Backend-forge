package com.backendforge.academy.bookmark;

import com.backendforge.academy.security.UserPrincipal;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

/**
 * Bookmarks and private notes (authenticated — the default rule in SecurityConfig
 * requires a signed-in user for any path not explicitly public).
 *
 * <pre>
 *   GET    /api/bookmarks                 list saved lessons, newest first
 *   GET    /api/bookmarks/{lessonId}      { lessonId, bookmarked, note }
 *   PUT    /api/bookmarks/{lessonId}      body { "note": "..." } — add/update, null note keeps it
 *   DELETE /api/bookmarks/{lessonId}      remove the bookmark and its note
 * </pre>
 */
@RestController
@RequestMapping("/api/bookmarks")
public class BookmarkController {

    private final BookmarkService bookmarks;

    public BookmarkController(BookmarkService bookmarks) {
        this.bookmarks = bookmarks;
    }

    public record NoteRequest(String note) {}

    @GetMapping
    public List<BookmarkService.BookmarkDto> list(@AuthenticationPrincipal UserPrincipal principal) {
        return bookmarks.list(principal.user().getId());
    }

    @GetMapping("/{lessonId}")
    public Map<String, Object> get(@AuthenticationPrincipal UserPrincipal principal,
                                   @PathVariable String lessonId) {
        Long userId = principal.user().getId();
        try {
            BookmarkService.BookmarkDto b = bookmarks.get(userId, lessonId);
            return Map.of("lessonId", lessonId, "bookmarked", true, "note", b.note());
        } catch (com.backendforge.academy.common.NotFoundException e) {
            return Map.of("lessonId", lessonId, "bookmarked", false, "note", "");
        }
    }

    @PutMapping("/{lessonId}")
    public BookmarkService.BookmarkDto save(@AuthenticationPrincipal UserPrincipal principal,
                                            @PathVariable String lessonId,
                                            @RequestBody(required = false) NoteRequest request) {
        String note = request == null ? null : request.note();
        return bookmarks.save(principal.user().getId(), lessonId, note);
    }

    @DeleteMapping("/{lessonId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal UserPrincipal principal,
                       @PathVariable String lessonId) {
        bookmarks.delete(principal.user().getId(), lessonId);
    }
}
