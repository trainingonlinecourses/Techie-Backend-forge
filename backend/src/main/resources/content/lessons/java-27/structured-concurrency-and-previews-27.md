---
title: Structured Concurrency, JFR Redaction and Vector API — Java 27
summary: Java 27 previews Structured Concurrency for the seventh time with an open() factory and Joiners, redacts secrets in JFR recordings by default, and re-incubates the Vector API.
order: 5
minutes: 18
topics: [structured concurrency, StructuredTaskScope, JFR redaction, Vector API, pentesting, jep533, jep536, jep537, java27]
docs:
  - https://openjdk.org/jeps/533
  - https://openjdk.org/jeps/536
  - https://openjdk.org/jeps/537
  - https://docs.oracle.com/en/java/javase/27/docs/api/
---
# Structured Concurrency, JFR Redaction and Vector API — Java 27

## Beginner mental model

Think of a team doing one job. A team lead opens a task board, starts subtasks, and waits at the board until every subtask is finished or cancelled. No worker can outlive the board. That is structured concurrency: the scope owns the threads.

## What Java 27 Changes Here

Three JEPs cover concurrency and diagnostics:

- **JEP 533 — Structured Concurrency (Seventh Preview).** The API gains a third type parameter for checked exceptions, a new `StructuredTaskScope.open(...)` factory set, and a `Joiner.awaitAll()` removal.
- **JEP 536 — JFR In-Process Data Redaction (final).** JDK Flight Recorder hides secrets in command-line arguments, environment variables and system properties **before** data leaves the process.
- **JEP 537 — Vector API (Twelfth Incubator).** No API change. The bundled SLEEF math library moves to 3.9.0.

## The Code — StructuredTaskScope in Java 27

```java
import java.time.Duration;
import java.util.List;
import java.util.concurrent.StructuredTaskScope;
import java.util.concurrent.StructuredTaskScope.Joiner;

public class ScopeDemo {
    record Quote(String supplier, double price) { }

    static double cheapest() throws Exception {
        try (var scope = StructuredTaskScope.open(
                Joiner.<Quote>allSuccessfulOrThrow(),
                c -> c.withTimeout(Duration.ofSeconds(2)))) {

            var a = scope.fork(() -> new Quote("alpha", 49.99));
            var b = scope.fork(() -> new Quote("beta", 45.50));

            List<Quote> quotes = scope.join();
            System.out.println("Collected " + quotes.size() + " quotes");
            return quotes.stream().mapToDouble(Quote::price).min().orElseThrow();
        }
    }

    public static void main(String[] args) throws Exception {
        System.out.println("Cheapest: " + cheapest());
    }
}
```

<!-- why -->
**What this code shows:**

- `StructuredTaskScope.open(...)` creates a scope with a joiner and a timeout configuration.
- `Joiner.allSuccessfulOrThrow()` waits for every subtask and fails the join if any subtask fails.
- `scope.join()` returns the list of results directly. `fork` still returns a `Subtask` for its own result.
- The `try`-with-resources block guarantees that every forked thread ends before the method moves on.

## JFR Redaction — No More Leaked Secrets

Before Java 27, a flight recording could capture the value of `ACCESS_TOKEN`, `-Djavax.net.ssl.keyStorePassword=...` and `--dbpassword ...`. JFR now records `[REDACTED]` by default. The default key filters include `*password*`, `*secret*`, `*token*`, `*credential*` and `*private*key*`.

```bash
# Default redaction is on. Add your own filters:
java -XX:FlightRecorderOptions:'redact-key=+confidential,redact-argument=--dbpassword *' \
     -XX:StartFlightRecording:filename=dump.jfr -jar app.jar --dbpassword s3cret

# Confirm redaction while debugging filter matches
java -Xlog:jfr+redact=debug -XX:StartFlightRecorder:filename=dump.jfr -jar app.jar

# Read the recording back
jfr print --events InitialEnvironmentVariable,InitialSystemProperty,JVMInformation dump.jfr
```

<!-- why -->
**What this code shows:**

- `redact-key` matches environment variables and system properties by glob. The `+` keeps the defaults.
- `redact-argument` can match several arguments in a row, so `--dbpassword s3cret` hides both.
- `[REDACTED]` in `jfr print` output proves the secret is gone.
- To turn it off completely, pass `redact-argument=none,redact-key=none`.

## Vector API — Still Incubating

The Vector API expresses data-parallel work in a form the JIT compiles to SIMD instructions on x64 (SSE, AVX) and AArch64 (NEON, SVE). Java 27 re-incubates it with the same API.

```bash
# Enable the incubator module when running
java --add-modules jdk.incubator.vector VectorDemo.java

# Compile code that imports jdk.incubator.vector
javac --add-modules jdk.incubator.vector VectorDemo.java
```

<!-- why -->
**What this code shows:**

- Incubator APIs live in a named module, so they need `--add-modules`.
- The API stays incubating until Project Valhalla value classes land, so expect more incubations.

## Common Mistakes

| Mistake | Problem | Fix |
|---|---|---|
| Leaking the scope outside `try`-with-resources | `StructureViolationException` | Always open the scope in the `try` header |
| Reusing a closed scope | Closed scopes reject new subtasks | Open a new scope per unit of work |
| Relying on JFR scrubbing after the fact | Crash dumps could keep raw data | Keep in-process redaction on |
| Using Vector API in portable code | API still incubating | Hide it behind an internal layer |

## Key Takeaways

1. **Scope owns the threads.** `StructuredTaskScope.open(...)` makes task lifetimes bounded and visible.
2. **Joiners give results.** `allSuccessfulOrThrow()` returns all results, or throws if any task fails.
3. **Secrets stay in the process.** JFR records `[REDACTED]` for keys and arguments that look sensitive.
4. **Vector API is still incubating.** Enable `jdk.incubator.vector` to use it.
5. **Check preview flags.** Structured Concurrency still needs `--enable-preview` in Java 27.

## References

- [OpenJDK — JEP 533: Structured Concurrency (Seventh Preview)](https://openjdk.org/jeps/533)
- [OpenJDK — JEP 536: JFR In-Process Data Redaction](https://openjdk.org/jeps/536)
- [OpenJDK — JEP 537: Vector API (Twelfth Incubator)](https://openjdk.org/jeps/537)
- [Oracle — Java 27 API documentation](https://docs.oracle.com/en/java/javase/27/docs/api/)
