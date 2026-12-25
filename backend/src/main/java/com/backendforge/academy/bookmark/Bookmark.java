package com.backendforge.academy.bookmark;

import com.backendforge.academy.user.User;
import jakarta.persistence.*;

import java.time.Instant;

/**
 * A learner's saved lesson ("My list") with an optional private note.
 * One row per (user, lesson); removing the bookmark removes the note too.
 */
@Entity
@Table(name = "bookmarks",
        uniqueConstraints = @UniqueConstraint(columnNames = {"user_id", "lesson_id"}))
public class Bookmark {

    /** Maximum note length in characters — matches what the frontend allows. */
    public static final int MAX_NOTE_LENGTH = 5000;

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id")
    private User user;

    @Column(name = "lesson_id", nullable = false)
    private String lessonId;

    @Column(nullable = false, length = MAX_NOTE_LENGTH)
    private String note = "";

    @Column(nullable = false)
    private Instant createdAt = Instant.now();

    @Column(nullable = false)
    private Instant updatedAt = Instant.now();

    public Long getId() { return id; }
    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }
    public String getLessonId() { return lessonId; }
    public void setLessonId(String lessonId) { this.lessonId = lessonId; }
    public String getNote() { return note; }
    public void setNote(String note) { this.note = note; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
