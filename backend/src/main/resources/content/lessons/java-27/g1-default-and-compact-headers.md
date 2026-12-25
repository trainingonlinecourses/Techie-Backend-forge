---
title: Java 27 Defaults — G1 Everywhere and Compact Object Headers
summary: Java 27 turns two memory improvements on by default — G1 becomes the garbage collector in every environment, and compact object headers shrink every Java object on the heap.
order: 1
minutes: 18
topics: [g1, garbage collector, compact object headers, jep523, jep534, java27]
docs:
  - https://openjdk.org/jeps/523
  - https://openjdk.org/jeps/534
  - https://docs.oracle.com/en/java/javase/27/docs/api/
---
# Java 27 Defaults — G1 Everywhere and Compact Object Headers

## Beginner mental model

Think of it like a warehouse. Every box (object) carries a fixed-size label (the object header) with its class, lock state and identity hash. Compact headers make that label 32 bits shorter. Java 27 also changes the cleaner: G1 now cleans every warehouse, small or large.

Java 27 shipped on 15 September 2026. It is **not** an LTS release. Java 25 stays the current LTS, and Java 29 is the next planned LTS. Two of the four final JEPs change defaults, so existing code gets the benefit without any edits.

## The Two Final JEPs

| JEP | Change | Before Java 27 | In Java 27 |
|---|---|---|---|
| 523 | Default garbage collector | Serial GC on small machines (1 CPU or under ~1792 MB) | G1 everywhere |
| 534 | Object header layout | 96 bits on 64-bit JVMs | 64 bits (compact) by default |

`JEP 523` only changes the choice when you do **not** name a collector. If you pass `-XX:+UseSerialGC`, `-XX:+UseZGC` or `-XX:+UseParallelGC`, the JVM obeys you.

`JEP 534` is the default step for the Compact Object Headers feature. The feature first appeared as an experiment in Java 24 and as a product option in Java 25 (`-XX:+UseCompactObjectHeaders`).

## The Code

```java
public class HeadersDemo {
    record Point(int x, int y) { }

    public static void main(String[] args) {
        Runtime rt = Runtime.getRuntime();
        long before = rt.totalMemory() - rt.freeMemory();

        Point[] points = new Point[1_000_000];
        for (int i = 0; i < points.length; i++) {
            points[i] = new Point(i, i * 2);
        }

        long after = rt.totalMemory() - rt.freeMemory();
        System.out.println("Objects created: " + points.length);
        System.out.println("Heap used by them: ~" + (after - before) / (1024 * 1024) + " MB");
        System.out.println("Last point: " + points[points.length - 1]);
    }
}
```

<!-- why -->
**What this code shows:**

- Creates one million small `Point` records and keeps them in an array.
- Measures used heap before and after the loop.
- On Java 27 the same program needs less heap than on Java 21, because each object header is 32 bits smaller.
- The exact number depends on heap state, so compare the output on two JDKs to see the effect.

## Checking and Overriding the Defaults

```bash
# Which collector is selected? (G1 is now the answer everywhere)
java -XX:+PrintFlagsFinal -version | grep UseG1GC

# Turn compact headers off if a native tool or agent misreads objects
java -XX:-UseCompactObjectHeaders -jar app.jar

# Keep Serial GC on a very small container, if it measures faster for you
java -XX:+UseSerialGC -jar app.jar
```

<!-- why -->
**What this code shows:**

- `-XX:+PrintFlagsFinal` prints the JVM's final flag values, so you can confirm the default.
- `-XX:-UseCompactObjectHeaders` is the escape hatch. The old 96-bit layout still exists.
- The last command shows that an explicit collector choice always beats the new default.

## Measured Gains and Limits

- Oracle reports about 22% less heap and 8% less CPU time on SPECjbb2015 with compact headers.
- In another benchmark, garbage collections fell by 15% with both G1 and Parallel.
- Smaller objects fit cache lines better, so data locality improves.
- Future features such as Project Valhalla reserve bits in the header, which is why the compact layout matters.

## Common Mistakes

| Mistake | Problem | Fix |
|---|---|---|
| Assuming G1 is always faster on tiny heaps | Serial can still win on very small, single-CPU workloads | Measure, then pass `-XX:+UseSerialGC` if it wins |
| Disabling compact headers in production | You lose the heap savings for no reason | Disable only for a confirmed tool problem |
| Reading `used` heap as exact object size | GC and JIT noise affects the number | Compare two JDK runs, not one snapshot |

## Key Takeaways

1. **G1 is the default everywhere.** The JVM no longer falls back to Serial GC on small machines.
2. **Compact object headers are on by default.** An object header drops from 96 bits to 64 bits.
3. **You can still choose.** Explicit GC flags work as before, and `-XX:-UseCompactObjectHeaders` restores the old layout.
4. **No code changes needed.** These are JVM defaults, so existing JARs benefit.
5. **Java 27 is not LTS.** Plan production upgrades on Java 25, or test 27 for the new defaults.

## References

- [OpenJDK — JEP 523: Make G1 the Default Garbage Collector in All Environments](https://openjdk.org/jeps/523)
- [OpenJDK — JEP 534: Compact Object Headers by Default](https://openjdk.org/jeps/534)
- [Oracle — Java 27 API documentation](https://docs.oracle.com/en/java/javase/27/docs/api/)
