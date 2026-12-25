---
title: Lazy Constants — Immutable Values Built on Demand (Java 27)
summary: The Lazy Constants preview API in Java 27 lets a final field hold a value that is computed once, lazily and safely across threads. It replaces double-checked locking with one line.
order: 3
minutes: 18
topics: [lazy constants, lazyconstant, deferred immutability, preview api, jep531, java27]
docs:
  - https://openjdk.org/jeps/531
  - https://docs.oracle.com/en/java/javase/27/docs/api/
---
# Lazy Constants — Immutable Values Built on Demand (Java 27)

## Beginner mental model

Think of it like a sealed envelope that writes its own letter the first time you open it. You promise the letter never changes after that. You do not pay for writing until someone asks, and two people opening the envelope at once still get one letter.

## The Problem

A `final` field must be set in the constructor, so every object graph is built at startup. A mutable field can be lazy, but then you need locks, `volatile`, or double-checked locking. Those patterns are easy to get wrong in a multi-threaded program.

Lazy Constants fill the gap. The field stays `final`. The value is created by a function the first time `get()` runs. The function runs at most once, even with many threads.

## History in Three Releases

- **Java 25 (JEP 502):** first preview as `StableValue`.
- **Java 26 (JEP 526):** renamed to `LazyConstant`, with lazy `List` and `Map` factories.
- **Java 27 (JEP 531, third preview):** `isInitialized` and `orElse` are removed, and `Set.ofLazy(...)` is added.

The API is still a preview API, so compile and run with `--enable-preview`.

## The Code

```java
import java.lang.LazyConstant;
import java.util.List;
import java.util.Map;
import java.util.Set;

public class LazyDemo {
    static final LazyConstant<HeavyConfig> CONFIG =
            LazyConstant.of(() -> HeavyConfig.load());

    static final Map<String, PriceList> LISTS =
            Map.ofLazy(Set.of("retail", "partner"), PriceList::forChannel);

    record HeavyConfig(String url) {
        static HeavyConfig load() {
            System.out.println("Loading config (only once)");
            return new HeavyConfig("jdbc:postgresql://db:5432/shop");
        }
    }

    record PriceList(String channel) {
        static PriceList forChannel(String channel) {
            System.out.println("Building price list for " + channel);
            return new PriceList(channel);
        }
    }

    public static void main(String[] args) {
        System.out.println("Before use: nothing loaded");
        System.out.println(CONFIG.get().url());
        System.out.println(CONFIG.get().url());

        System.out.println(LISTS.get("retail"));
        System.out.println(LISTS.get("partner"));
        System.out.println("Done");
    }
}
```

<!-- why -->
**What this code shows:**

- `LazyConstant.of(...)` stores a computing function. Nothing runs until the first `get()`.
- The second `CONFIG.get()` returns the same object without running the lambda again.
- `Map.ofLazy(keys, fn)` builds each value on its first read. Values not read are never created.
- The `final static` fields let the JVM treat the values as true constants for optimization.

Sample output:

```text
Before use: nothing loaded
Loading config (only once)
jdbc:postgresql://db:5432/shop
jdbc:postgresql://db:5432/shop
Building price list for retail
PriceList[channel=retail]
Building price list for partner
PriceList[channel=partner]
Done
```

<!-- why -->
**What this code shows:**

- The load message appears once, not twice.
- Each map entry loads only when its key is requested.
- Order matters: lazy work happens on first access, not at class load.

## The Three Collection Factories

| Factory | What it returns | Example |
|---|---|---|
| `List.ofLazy(size, i -> value)` | Fixed-size list, each slot lazy | Worker pools indexed by thread |
| `Map.ofLazy(keys, k -> value)` | Map with known keys, lazy values | Per-tenant services |
| `Set.ofLazy(candidates, e -> bool)` | Set whose membership is computed lazily | Feature flags |

## How to Run It

```bash
javac --release 27 --enable-preview LazyDemo.java
java --enable-preview LazyDemo
```

<!-- why -->
**What this code shows:**

- The preview API needs `--enable-preview` at compile time and at run time.
- Without the flags, `javac` reports that `LazyConstant` is a preview API.

## Common Mistakes

| Mistake | Problem | Fix |
|---|---|---|
| Using `get()` inside the computing function | Infinite recursion or a deadlock | Pass data in, do not read the same constant |
| Storing a lazy constant in a non-final field | JVM cannot constant-fold it | Declare the field `final` |
| Expecting values to be created eagerly | Startup does less work, first request does more | Warm the constants at startup if latency matters |
| Calling old `orElse` / `isInitialized` | Removed in the Java 27 preview | Use `get()` only |

## Key Takeaways

1. **Lazy and immutable.** A lazy constant computes once, then never changes.
2. **Thread-safe by design.** No double-checked locking, no `volatile` field.
3. **Better startup.** Build expensive objects only when they are first needed.
4. **Collections too.** `List`, `Map` and `Set` each have an `ofLazy` factory in Java 27.
5. **Still preview.** Enable preview features to compile and run the examples.

## References

- [OpenJDK — JEP 531: Lazy Constants (Third Preview)](https://openjdk.org/jeps/531)
- [Oracle — Java 27 API documentation](https://docs.oracle.com/en/java/javase/27/docs/api/)
