package com.backendforge.academy.config;

import com.backendforge.academy.security.JwtAuthFilter;
import com.backendforge.academy.security.RestAccessDeniedHandler;
import com.backendforge.academy.security.RestAuthEntryPoint;
import com.backendforge.academy.user.UserRepository;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.ProviderManager;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfigurationSource;

import static org.springframework.security.config.Customizer.withDefaults;

import org.springframework.core.env.Environment;

/**
 * The heart of the security layer. Stateless API security:
 * <ul>
 *   <li>public: auth endpoints, content browsing, health</li>
 *   <li>authenticated: chat, progress, me</li>
 *   <li>admin-only routes are enforced via method security ({@code @PreAuthorize})</li>
 * </ul>
 *
 * @see <a href="https://docs.spring.io/spring-security/reference/servlet/architecture.html">Security architecture</a>
 */
@Configuration
@EnableWebSecurity
@EnableMethodSecurity
public class SecurityConfig {

    private final DatabaseConfig databaseConfig;

    public SecurityConfig(DatabaseConfig databaseConfig) {
        this.databaseConfig = databaseConfig;
    }

    @Bean
    SecurityFilterChain securityFilterChain(HttpSecurity http,
                                            JwtAuthFilter jwtAuthFilter,
                                            RestAuthEntryPoint entryPoint,
                                            RestAccessDeniedHandler deniedHandler,
                                            @Qualifier("corsConfigurationSource") CorsConfigurationSource cors,
                                            Environment env) throws Exception {
        // Guardrail: refuse to start in a non-local, non-test environment without an
        // external datasource. If this throws, the platform restarts the service (and the
        // operator knows to set DATABASE_URL) instead of silently serving from a transient
        // H2 file.
        databaseConfig.assertExternalDatabase(env, environment -> {
            String active = environment.getProperty("spring.profiles.active");
            if (active != null && (active.contains("local") || active.contains("test"))) {
                return true;
            }
            // The test runner sometimes reports spring.profiles.active as null; in that
            // case fall back to whether this JVM was forked by Maven Surefire.
            if (active == null && ("true".equalsIgnoreCase(System.getProperty("surefire.test.class"))
                        || "true".equalsIgnoreCase(System.getProperty("surefire.is.forked"))
                        || isRunningUnderSurefire())) {
                return true;
            }
            // No profile declared at all is the ordinary local case: the README's
            // `mvn spring-boot:run`, an IDE run or `java -jar` with no arguments.
            // Requiring an explicit --spring.profiles.active=local for those made
            // the documented dev command crash on startup. Distinguish a developer
            // machine from a hosted deployment by the platform's own marker
            // variables (Render, Railway, Heroku, Fly, Kubernetes) and by a
            // provider-assigned PORT, matching SeedData.isLocal()/AppConfig.
            // A local run is only accepted when no such marker is present, so a
            // hosted service still fails fast instead of silently using H2.
            if (active == null && !looksHosted(environment)) {
                return true;
            }
            return false;
        });

        http
            .csrf(AbstractHttpConfigurer::disable)               // stateless JWT API: no CSRF token needed
            .cors(withDefaults())
            .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .exceptionHandling(e -> e
                .authenticationEntryPoint(entryPoint)
                .accessDeniedHandler(deniedHandler))
            // Security headers, written as independent statements on h — no receiver
            // chaining between the different nested-config DSLs (their return types
            // differ across Spring Security versions, which breaks method chains).
            .headers(h -> {
                h.frameOptions(f -> f.deny());                     // X-Frame-Options: DENY (no frames)
                h.httpStrictTransportSecurity(hsts -> hsts         // HSTS: force HTTPS for 1 year
                    .includeSubDomains(true)
                    .maxAgeInSeconds(31536000)
                    // Unconditional: TLS terminates at the platform edge, so the
                    // app itself never sees an HTTPS request — without this matcher
                    // Spring would omit the header exactly where it matters.
                    .requestMatcher(request -> true));
                h.contentTypeOptions(cto -> {});                   // X-Content-Type-Options: nosniff
                h.referrerPolicy(rp -> rp.policy(                  // Referrer-Policy: strict-origin
                    org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter
                        .ReferrerPolicy.STRICT_ORIGIN_WHEN_CROSS_ORIGIN));
                h.permissionsPolicy(pp -> pp.policy(               // Permissions-Policy: deny camera, mic, geolocation
                    "camera=(), microphone=(), geolocation=()"));
                // CSP: the API serves JSON (and, if something ever renders a page from
                // this origin, that page may not load scripts/frames from anywhere).
                h.contentSecurityPolicy(csp -> csp.policyDirectives(
                    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; "
                        + "img-src 'self' data:; connect-src 'self'; font-src 'self' data:; "
                        + "frame-ancestors 'none'; base-uri 'self'; form-action 'self'"));
            })
            .authorizeHttpRequests(a -> a
                .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                .requestMatchers("/api/auth/**", "/api/content/**",
                        "/api/version", "/actuator/health", "/actuator/info", "/error").permitAll()
                // Certificate verification is public by design (like any credential
                // verification portal) — a code holder can confirm authenticity.
                .requestMatchers(HttpMethod.GET, "/api/certificates/verify/*").permitAll()
                // /api/labs is NOT public: lab sessions allocate server memory keyed by
                // session id, so an anonymous flood could exhaust the heap (memory DoS).
                // Quiz reads, certificates and analytics are also authenticated-only;
                // the SPA already gates those surfaces behind sign-in.
                .anyRequest().authenticated())
            .addFilterBefore(jwtAuthFilter, UsernamePasswordAuthenticationFilter.class);
        return http.build();
    }

    @Bean
    UserDetailsService userDetailsService(UserRepository users) {
        return username -> users.findByUsername(username)
                .map(com.backendforge.academy.security.UserPrincipal::new)
                .orElseThrow(() -> new UsernameNotFoundException("Unknown user: " + username));
    }

    @Bean
    DaoAuthenticationProvider authenticationProvider(UserDetailsService uds, PasswordEncoder encoder) {
        DaoAuthenticationProvider provider = new DaoAuthenticationProvider();
        provider.setUserDetailsService(uds);
        provider.setPasswordEncoder(encoder);
        return provider;
    }

    @Bean
    AuthenticationManager authenticationManager(DaoAuthenticationProvider provider) {
        return new ProviderManager(provider);
    }

    @Bean
    PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    /**
     * True when the environment carries a hosted-platform marker.
     *
     * <p>Render injects {@code RENDER}, Railway {@code RAILWAY_ENVIRONMENT},
     * Heroku {@code DYNO}, Fly.io {@code FLY_APP_NAME} and Kubernetes mounts
     * {@code KUBERNETES_SERVICE_HOST}. All of them also assign {@code PORT}, which
     * is what {@link com.backendforge.academy.config.AppConfig} already treats as
     * a deployment hint. A non-numeric or zero {@code PORT} is ignored for the
     * same reason as there: dev shells on Windows sometimes export it.
     */
    private boolean looksHosted(Environment env) {
        for (String marker : new String[]{"RENDER", "RAILWAY_ENVIRONMENT", "DYNO", "FLY_APP_NAME", "KUBERNETES_SERVICE_HOST"}) {
            if (env.getProperty(marker) != null) return true;
        }
        String port = env.getProperty("PORT");
        if (port == null || port.isBlank()) return false;
        try {
            return Integer.parseInt(port.trim()) > 0;
        } catch (NumberFormatException e) {
            return false;
        }
    }

    /**
     * Detects whether this JVM was forked by the Maven Surefire test plugin without
     * requiring a compile-time dependency on surefire (which is only on the test
     * classpath, not main). We probe by checking for the presence of a surefire-specific
     * system property or classpath resource that is only present in a forked test JVM.
     */
    private boolean isRunningUnderSurefire() {
        if ("true".equalsIgnoreCase(System.getProperty("surefire.test.class"))
                || "true".equalsIgnoreCase(System.getProperty("surefire.is.forked"))) {
            return true;
        }
        // Additional heuristic: the surefire plugin sets the "surefire.fork Number" system
        // property in forked JVMs (e.g. "surefire.forkNumber" = "1").
        String forkNum = System.getProperty("surefire.forkNumber");
        if (forkNum != null && !forkNum.isBlank()) {
            return true;
        }
        // Last resort: surefire writes a "surefire") temp directory marker when forking.
        try {
            return Class.forName(
                            "org.apache.maven.surefire.booter.ForkedBooter",
                            false,
                            getClass().getClassLoader()) != null;
        } catch (ClassNotFoundException ignored) {
            return false;
        }
    }
}
