---
title: Stable Values — Lazy, Thread-Safe, Single-Assignment Variables
summary: The StableValue API (JEP 502, preview in Java 25) gives you a thread-safe, lazy, single-assignment variable that is cheaper than volatile fields and safer than double-checked locking.
order: 1
minutes: 18
topics: [stable-values, lazy-initialization, thread-safety, jep502, java25]
docs:
  - https://openjdk.org/jeps/502
  - https://docs.oracle.com/en/java/javase/25/docs/api/
---
# Stable Values — Lazy, Thread-Safe, Single-Assignment Variables

Stable Values came as a preview in Java 25 (JEP 502), in the `java.lang` package. The API was renamed to Lazy Constants in Java 26 and refined again in Java 27 — see the Java 27 module for the current form.

## Beginner mental model

Think of a stable value like a sealed envelope. At first the envelope is empty. The first person who needs the content puts it in and seals the envelope. After that, everyone reads the same content, and the envelope can never hold anything else. The JVM can read the content as fast as a `final` field.

## The Concept, From Zero

In Java, when you want a value that is computed once and then never changes, you have several options, but each one has a problem:

- **Final field**: Must be set in the constructor, so it cannot be lazy.
- **Volatile field**: Thread-safe, but every read goes to main memory.
- **Double-checked locking**: Thread-safe and lazy, but easy to get wrong.
- **Memoizing supplier**: Works, but adds wrapper objects to every read.

`StableValue` solves all four problems. You create it with `StableValue.of()`. You set it with `orElseSet(...)`. The lambda runs at most once, even when several threads call it at the same time. If you like, `StableValue.supplier(...)` gives you a `Supplier` that sets on the first `get()`.

This is a preview API in Java 25. Compile and run it with `--enable-preview`:

```bash
javac --release 25 --enable-preview StableValueDemo.java
java --enable-preview StableValueDemo
```

<!-- why -->
**What this code shows:**

- `--release 25` targets the Java 25 API.
- `--enable-preview` turns on the preview API at compile time and at run time. You need it in both commands.

## The Code

```java
import java.util.function.Supplier;

public class StableValueDemo {

    record DatabaseConfig(String url, int poolSize) { }

    private static final StableValue<DatabaseConfig> CONFIG = StableValue.of();

    private static final Supplier<DatabaseConfig> LAZY_CONFIG =
        StableValue.supplier(() -> loadConfig());

    private static int loadCount = 0;

    private static DatabaseConfig loadConfig() {
        loadCount++;
        System.out.println("Loading config (call " + loadCount + ")");
        return new DatabaseConfig("jdbc:postgresql://localhost/orders", 10);
    }

    public static void main(String[] args) {
        DatabaseConfig first = CONFIG.orElseSet(StableValueDemo::loadConfig);
        DatabaseConfig second = CONFIG.orElseSet(StableValueDemo::loadConfig);
        System.out.println("Same object: " + (first == second));

        DatabaseConfig third = LAZY_CONFIG.get();
        DatabaseConfig fourth = LAZY_CONFIG.get();
        System.out.println("Supplier same object: " + (third == fourth));
        System.out.println("URL: " + third.url());
        System.out.println("Load calls: " + loadCount);
    }
}
```

<!-- why -->
**What this code shows:**

- `StableValue.of()` creates an empty stable value. Nothing is loaded yet.
- The first `orElseSet(...)` call runs `loadConfig()` and stores the result. The second call returns the stored object and does not run the lambda.
- `StableValue.supplier(...)` wraps the same idea as a `Supplier`, so callers use `get()`.
- `loadCount` prints `2`, not `4`. One load for the stable value and one for the stable supplier.
- `java.lang` is imported automatically, so no import line is needed for `StableValue`.

## Line-by-Line Explanation

| Line | What It Does | Why It Matters |
|------|-------------|----------------|
| `StableValue.of()` | Creates an empty stable value | Unset at start, so loading stays lazy |
| `CONFIG.orElseSet(...)` | Sets the value on first call, then returns it | The lambda runs at most once, even with many threads |
| `StableValue.supplier(...)` | Creates a lazy `Supplier` | Moves the how-to-load code next to the field |
| `first == second` | Compares object identity | Shows that both calls return the same instance |

## Real-World Scenarios

**Scenario 1: Lazy database connection pool.** A service declares `StableValue<ConnectionPool> POOL = StableValue.of()`. The first request that needs a connection calls `POOL.orElseSet(() -> ConnectionPool.create(config))`. Startup no longer opens a pool for a feature that nobody uses.

**Scenario 2: Feature flag checked on every request.** A field holds `StableValue<Boolean> FLAG = StableValue.of()`. Each request calls `FLAG.orElseSet(() -> flags.isEnabled("new-checkout"))`. The flag service is called once, not once per request.

**Scenario 3: Many independent objects.** `StableValue.list(8, _ -> new Worker())` creates a stable list. Each list element is a separate stable value. A single-threaded app creates only the workers it touches.

## Common Mistakes

| Mistake | Problem | Fix |
|---|---|---|
| Forgetting `--enable-preview` | Compiler or JVM rejects `StableValue` | Add the flag to both `javac` and `java` |
| Expecting to change the value later | A stable value is set at most once | Use a normal mutable field for changing state |
| Holding a nullable value | `orElseSet` does not accept `null` | Wrap the value in `Optional` |
| Using it on Java 26 or 27 | The API was renamed to Lazy Constant | Use `LazyConstant` on newer JDKs |

## Key Takeaways

1. **`StableValue` replaces double-checked locking.** You write one field and one `orElseSet` call.
2. **The lambda runs at most once.** The JVM guarantees this for concurrent callers.
3. **Reads are as fast as `final` fields.** After the value is set, the JVM can fold it as a constant.
4. **Two styles exist.** `StableValue.of()` sets at first use; `StableValue.supplier(...)` sets at first `get()`.
5. **It is a preview API in Java 25.** It needs `--enable-preview`, and Java 26 renamed it to `LazyConstant`.

## References

- [OpenJDK — JEP 502: Stable Values (Preview)](https://openjdk.org/jeps/502)
- [OpenJDK — JEP 526: Lazy Constants (Second Preview)](https://openjdk.org/jeps/526)
- [Oracle — Java 25 API documentation](https://docs.oracle.com/en/java/javase/25/docs/api/)
- [dev.java — the official OpenJDK site](https://dev.java/)
