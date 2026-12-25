---
title: Primitive Types in Patterns and switch — Java 27 Preview
summary: Java 27 previews primitive type patterns for instanceof and switch. A pattern matches only when the conversion is exact, so you can test and convert a value in one step without losing data.
order: 4
minutes: 16
topics: [pattern matching, primitive types, instanceof, switch, preview, jep532, java27]
docs:
  - https://openjdk.org/jeps/532
  - https://docs.oracle.com/en/java/javase/27/docs/api/
---
# Primitive Types in Patterns and switch — Java 27 Preview

## Beginner mental model

Think of it like pouring water into different glasses. Before, you had to guess the glass size and could spill water. Now `instanceof` and `switch` pick a glass that fits **exactly**. If the water does not fit, the pattern simply does not match.

## What Changed in Java 27

This feature has been in preview since Java 23. Java 27 ships the **fifth preview** (JEP 532) with no big change from Java 26. Three things are now possible:

1. **`instanceof` tests primitive types.** `i instanceof byte` is true only when `i` fits in a `byte` without loss.
2. **Primitive type patterns work in `instanceof` and `switch`.** `if (i instanceof byte b)` tests and binds `b` at once.
3. **`switch` accepts every primitive.** That includes `long`, `float`, `double` and `boolean`.

## The Code

```java
public class PrimitivePatternsDemo {
    static String describe(int value) {
        return switch (value) {
            case int i when i < 0 -> "negative: " + i;
            case int i when i < 100 -> "small: " + i;
            case int i -> "large: " + i;
        };
    }

    static String kind(boolean loggedIn) {
        return switch (loggedIn) {
            case true -> "user session";
            case false -> "guest session";
        };
    }

    public static void main(String[] args) {
        System.out.println(describe(-5));
        System.out.println(describe(42));
        System.out.println(describe(5000));
        System.out.println(kind(true));
        System.out.println(kind(false));

        int i = 1000;
        System.out.println("fits in byte? " + (i instanceof byte));
        System.out.println("fits in short? " + (i instanceof short));

        Object value = 1000000;
        if (value instanceof Integer n && n instanceof short s) {
            System.out.println("short value: " + s);
        } else {
            System.out.println("not a short");
        }
    }
}
```

<!-- why -->
**What this code shows:**

- The first `switch` uses guards (`when`) and a final catch-all pattern `case int i`.
- The boolean `switch` has no `default`, because `true` and `false` cover every value.
- `i instanceof byte` is a safe-cast test. 1000 fits in a `short` but not in a `byte`.
- `n instanceof short s` tests exactness and binds `s` in the same step.

Sample output:

```text
negative: -5
small: 42
large: 5000
user session
guest session
fits in byte? false
fits in short? true
short value: 1000000
```

<!-- why -->
**What this code shows:**

- 1000 does not fit in a byte but fits in a short.
- 1,000,000 fits in a short, so the pattern matches and `s` is bound.
- The output shows that patterns check the value, not only the type.

## Exactness Rules in One Table

| Source | Pattern | Match? | Why |
|---|---|---|---|
| `int i = 42;` | `i instanceof byte b` | yes | 42 fits in a byte exactly |
| `int i = 1000;` | `i instanceof byte` | no | would lose data |
| `int i = 16_777_217;` | `i instanceof float` | no | float has 24 bits of precision |
| `double d = 1000.0;` | `d instanceof int` | yes | 1000.0 has no fraction |
| `double d = 1000.5;` | `d instanceof int` | no | fraction would be lost |

## Dominance and Exhaustiveness

`switch` uses dominance to reject unreachable cases. A pattern that always matches the selector type dominates later cases. For example, `case long q` dominates `case int i`, and `case int i` followed by another `case` is a compile error.

Floating-point case labels must match the selector type. A `float` selector needs `0f`, not `0`. Two literals that round to the same float are a compile error.

## Run It

```bash
javac --release 27 --enable-preview PrimitivePatternsDemo.java
java --enable-preview PrimitivePatternsDemo
```

<!-- why -->
**What this code shows:**

- Primitive patterns are a preview feature, so both commands need `--enable-preview`.
- Older JDKs reject `case int i` at top level, so the example only compiles on Java 23 or newer.

## Key Takeaways

1. **`instanceof` now checks values.** `i instanceof byte` is true only for exact conversions.
2. **Patterns bind directly.** `if (i instanceof byte b)` replaces a test plus a cast.
3. **Every primitive works in `switch`.** `long`, `float`, `double` and `boolean` are allowed.
4. **Dominance checks are stricter.** Unreachable cases fail at compile time.
5. **Still preview in 27.** Expect `--enable-preview` and possible changes in Java 28.

## References

- [OpenJDK — JEP 532: Primitive Types in Patterns, instanceof, and switch (Fifth Preview)](https://openjdk.org/jeps/532)
- [Oracle — Java 27 API documentation](https://docs.oracle.com/en/java/javase/27/docs/api/)
