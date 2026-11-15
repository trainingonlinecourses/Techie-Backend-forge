package com.backendforge.academy;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

/**
 * BackendForge Academy — a full-stack Spring learning platform.
 *
 * <p>Run with: {@code mvn spring-boot:run} (from the backend/ directory).
 * The web UI (frontend/) talks to this API on port 8080.
 * All 675 lessons with proper summaries loaded.
 */
@EnableScheduling
@SpringBootApplication
public class AcademyApplication {

    public static void main(String[] args) {
        normaliseShellPortZero();
        SpringApplication.run(AcademyApplication.class, args);
    }

    /**
     * Ignores a {@code PORT=0} exported by the shell.
     *
     * <p>Git Bash on Windows exports {@code PORT=0}, and the embedded container reads
     * that literally as "bind an ephemeral port". The app then starts on a random
     * port such as :50486 while the Vite dev proxy — plus every bookmark and CORS
     * entry — still points at :8080, so the UI loads but every API call is refused.
     * AppConfig and SeedData already treat a non-positive {@code PORT} as "not a
     * hosted deployment"; this applies the same rule to the actual bind.
     *
     * <p>Set here rather than in {@code application.yml} because a Java system
     * property outranks config data but is outranked by the command line, so an
     * explicit {@code --server.port} still wins. Tests never run {@code main}, so
     * random-port test contexts are unaffected.
     */
    private static void normaliseShellPortZero() {
        String rawPort = System.getenv("PORT");
        if (rawPort == null || rawPort.isBlank()) return;
        try {
            if (Integer.parseInt(rawPort.trim()) > 0) return;
        } catch (NumberFormatException e) {
            return; // not a port hint — leave the configuration alone
        }
        if (System.getProperty("server.port") == null) {
            System.setProperty("server.port", "8080");
            System.out.println("[AcademyApplication] PORT=0 from the shell is ignored; "
                    + "binding 8080 so the frontend proxy can reach the API.");
        }
    }
}
