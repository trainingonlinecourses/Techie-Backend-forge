---
title: Flexible Constructors — Fields Before super()
summary: Java 25 finalized flexible constructor bodies (JEP 513), allowing statements before super() in constructors, so fields can be validated and initialized before the parent constructor runs and static factory methods are no longer needed.
order: 2
minutes: 18
topics: [flexible-constructors, super-before, constructor-ordering, jep513, java25]
docs:
  - https://openjdk.org/jeps/513
---
# Flexible Constructors — Fields Before super()

## Beginner mental model

Think of a constructor like a builder who must lay the foundation before the walls go up. Flexible constructor bodies let the builder check the materials and prepare the ground before calling the parent builder. If the check fails, the parent builder never starts.

## The Concept, From Zero

In Java, the very first statement in a constructor must be either `this()` or `super()`. This restriction means you can't validate or compute arguments before passing them to the parent constructor:

```java
class PositiveNumber {
    PositiveNumber(int value) {
        // Can't validate before super()!
        super(value < 0 ? 0 : value);  // Workaround
    }
}
```

<!-- why -->
**What this code shows:**

- Defines `PositiveNumber`.

Java 25 finalizes this change (JEP 513). You can now do calculations, validations, and even field assignments before calling `super()`. The rule is simple: you cannot read a field of the object under construction before `super()` runs.

## The Code


**What this code does — step by step:**

1. Before Java 22: couldn't validate before super()
2. Workaround: use static method
3. Since Java 25: validate before super() (final in JEP 513)
4. `int safeW = Math.max(0, w);` — ✅ Before super()
5. `int safeH = Math.max(0, h);` — ✅ Before super()
6. Even more useful: compute derived values
7. Parent gets clean data

The same code, clean:

```java
public class Rectangle {
    private final int width;
    private final int height;

    Rectangle(int w, int h) {
        this.width = w;
        this.height = h;
    }
}

class SafeRectangle extends Rectangle {
    SafeRectangle(int w, int h) {
        super(Math.max(0, w), Math.max(0, h));
    }
}

class BetterRectangle extends Rectangle {
    BetterRectangle(int w, int h) {
        int safeW = Math.max(0, w);
        int safeH = Math.max(0, h);
        super(safeW, safeH);
    }
}

class UserProfile extends BaseUser {
    UserProfile(String name, String email) {
        super(name.toLowerCase().trim(), email.toLowerCase().trim());
    }
}
```

<!-- why -->
**What this code shows:**

- Defines `Rectangle` and `SafeRectangle` and 2 more type(s).
- Uses inheritance.

## Key Takeaways

1. **Statements before super()** — validate, compute, or transform before passing to parent
2. **No more static factory workarounds** — cleaner constructor logic
3. **Same initialization order** — fields are still zeroed before any constructor runs
4. **Final since Java 25** — no preview flag needed
5. **Only simple expressions** — you can't call instance methods before super()

## References

- [W3Schools — Java Tutorial](https://www.w3schools.com/java/)
- [Oracle — official JDK documentation](https://docs.oracle.com/en/java/javase/26/docs/api/)
