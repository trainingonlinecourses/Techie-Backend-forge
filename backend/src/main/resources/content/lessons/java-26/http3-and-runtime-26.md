---
title: Java 26 Features — HTTP/3, AOT Caching and Faster G1
summary: Java 26 adds HTTP/3 to the built-in HTTP Client, lets ahead-of-time object caching work with any garbage collector, cuts G1 synchronization for more throughput, and starts the path to strict final fields.
order: 2
minutes: 18
topics: [http3, http client, ahead-of-time caching, g1, final fields, jep517, jep516, jep522, java26]
docs:
  - https://openjdk.org/projects/jdk/26
  - https://openjdk.org/jeps/517
  - https://openjdk.org/jeps/516
  - https://docs.oracle.com/en/java/javase/26/docs/api/
---
# Java 26 Features — HTTP/3, AOT Caching and Faster G1

## Beginner mental model

Think of Java 26 as a service upgrade, not a new room. The house (the language) stays the same. The pipes get better: the HTTP Client can speak HTTP/3, startup caches work with every garbage collector, and G1 uses fewer locks. Java 26 shipped on 17 March 2026. It is **not** an LTS release. Java 25 is the LTS before it.

## The Final JEPs in Java 26

| JEP | Change | What it means for you |
|---|---|---|
| 517 | HTTP/3 for the HTTP Client API | `HttpClient` can use HTTP/3 over QUIC, with no extra library |
| 516 | Ahead-of-time object caching with any GC | AOT caches are no longer limited to G1 |
| 522 | G1 GC: improve throughput by reducing synchronization | Fewer locks on hot paths, more throughput on many cores |
| 500 | Prepare to make final mean final | The JVM warns when code changes a final field by reflection |
| 504 | Remove the Applet API | Old applet classes are gone; browsers dropped plugin support long ago |

Previews in Java 26 are JEP 524 (PEM encodings, second preview), JEP 525 (structured concurrency, sixth preview), JEP 526 (lazy constants, second preview), JEP 529 (Vector API, eleventh incubator) and JEP 530 (primitive types in patterns, fourth preview). The Java 27 module covers the newest versions of these previews.

## HTTP/3 in the HTTP Client

HTTP/3 runs over QUIC on UDP instead of TCP. It sets up connections faster and avoids head-of-line blocking, so one slow packet does not hold up other requests. Java 26 adds `HTTP_3` to `HttpClient.Version`. If a server does not support HTTP/3, the client can fall back to HTTP/2 or HTTP/1.1 when you allow it.

```java
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;

public class Http3Demo {
    public static void main(String[] args) throws Exception {
        HttpClient client = HttpClient.newBuilder()
            .version(HttpClient.Version.HTTP_3)
            .connectTimeout(Duration.ofSeconds(5))
            .followRedirects(HttpClient.Redirect.NORMAL)
            .build();

        HttpRequest request = HttpRequest.newBuilder(URI.create("https://example.com"))
            .GET()
            .build();

        HttpResponse<String> response = client.send(request, HttpResponse.BodyHandlers.ofString());

        System.out.println("Status: " + response.statusCode());
        System.out.println("Protocol: " + response.version());
        System.out.println("Body length: " + response.body().length());
    }
}
```

<!-- why -->
**What this code shows:**

- Asks the client for HTTP/3 with `.version(HttpClient.Version.HTTP_3)`.
- Sends a simple GET request and waits for the response.
- `response.version()` prints the protocol that was actually used. The server decides, so you may see `HTTP_2` or `HTTP_1_1` on sites without HTTP/3.
- No third-party library is needed; `java.net.http` is part of the JDK.

## Faster Startup and Higher G1 Throughput

**JEP 516 — AOT object caching with any GC.** An ahead-of-time cache saves the work of loading and linking classes from a training run, so later runs start faster. Before Java 26 the saved objects were tied to G1. Now the cache works with ZGC, Shenandoah and the other collectors too, so you can pick a low-latency collector without giving up fast startup.

**JEP 522 — G1 GC throughput.** G1 protects shared data structures with locks. On machines with many cores, threads wait on those locks. Java 26 removes or shrinks several of those locks in hot paths. The result is better throughput for allocation-heavy workloads, with no flag to set.

```bash
# Check which GC the JVM picked
java -XX:+PrintFlagsFinal -version | grep UseG1GC

# A warning tells you when reflection changes a final field (JEP 500)
java --illegal-final-field-mutation=warn -cp app.jar App
```

<!-- why -->
**What this code shows:**

- The first command confirms the selected garbage collector.
- The second command asks the JVM to warn when deep reflection writes to a `final` field. Java 26 prepares for a future release where that mutation is denied by default. `--illegal-final-field-mutation=allow`, `warn` and `deny` give you time to fix old libraries first.
- Neither command needs a code change.

## Common Mistakes

| Mistake | Problem | Fix |
|---|---|---|
| Assuming every server speaks HTTP/3 | Many servers still use HTTP/2 or HTTP/1.1 | Read `response.version()` and allow fallback |
| Expecting HTTP/3 to speed up small local calls | QUIC setup costs can outweigh the gain | Measure before you switch |
| Changing `final` fields by reflection | Java 26 warns, future releases deny it | Remove the reflection hack |
| Treating Java 26 as LTS | It gets updates for six months only | Use Java 25 LTS for production, or test 26 for the new features |

## Key Takeaways

1. **HTTP/3 is built in.** Set `HttpClient.Version.HTTP_3` and no extra library is needed.
2. **AOT caching works with any GC.** Fast startup no longer forces G1.
3. **G1 uses fewer locks.** Throughput improves with no flags.
4. **Final fields get stricter.** Java 26 warns about illegal final-field mutation.
5. **Previews continue.** Lazy constants, structured concurrency, primitive patterns, PEM and Vector remain previews in Java 26; see the Java 27 module for the latest.

## References

- [OpenJDK — JDK 26 project page](https://openjdk.org/projects/jdk/26)
- [OpenJDK — JEP 517: HTTP/3 for the HTTP Client API](https://openjdk.org/jeps/517)
- [OpenJDK — JEP 516: Ahead-of-Time Object Caching with Any GC](https://openjdk.org/jeps/516)
- [OpenJDK — JEP 522: G1 GC: Improve Throughput by Reducing Synchronization](https://openjdk.org/jeps/522)
- [Oracle — Java 26 API documentation](https://docs.oracle.com/en/java/javase/26/docs/api/)
