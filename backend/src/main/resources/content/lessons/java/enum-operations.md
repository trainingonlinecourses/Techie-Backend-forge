---
title: Enum Operations — valueOf, EnumSet, EnumMap and Strategy Patterns
summary: Using enums beyond simple constants — EnumSet for fast bitset operations, EnumMap for type-safe mapping, abstract methods per constant, and the strategy pattern that replaces whole class hierarchies.
order: 29
minutes: 20
topics: [enumset, enummap, enum-values, enum-valueof, enum-strategy, enum-abstract-method, bitwise-enum]
docs:
  - https://docs.oracle.com/javase/tutorial/java/javaOO/enum.html
  - https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/EnumSet.html
  - https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/EnumMap.html
---

# Enum Operations — valueOf, EnumSet, EnumMap and Strategy Patterns

## The concept: enums are full-fledged types

Beginners use enums as named constants (`Status.ACTIVE`). But enums in Java are **full classes** — they can have fields, constructors, abstract methods, and implement interfaces. The JDK also provides specialized collections (`EnumSet`, `EnumMap`) that are dramatically faster than `HashSet`/`HashMap` for enum keys because they use bitmasks internally.

**The mental model:** an enum constant is a **singleton instance** of its enum type. `Status.ACTIVE` is literally `new Status()`. This means enums can carry behavior, not just names.

## Core enum operations: values() and valueOf()


**What this code does — step by step:**

1. values() — returns ALL constants as an array (useful for iteration, validation)
2. `Status[] all = Status.values();` — [ACTIVE, INACTIVE, PENDING, DELETED]
3. ACTIVE ordinal 0, INACTIVE ordinal 1, PENDING ordinal 2, DELETED ordinal 3
4. valueOf(String) — converts a string to the enum constant (throws IllegalArgumentException)
5. `Status s = Status.valueOf("ACTIVE");` — s == Status.ACTIVE
6. `Status bad = Status.valueOf("active");` — THROWS IllegalArgumentException!
7. valueOf is CASE-SENSITIVE — must match the constant name exactly

The same code, clean:

```java
public class Main {

    public static void main(String[] args) {
        public enum Status {
            ACTIVE, INACTIVE, PENDING, DELETED;
        }

        Status[] all = Status.values();
        for (Status s : Status.values()) {
            System.out.println(s.name() + " ordinal " + s.ordinal());
        }

        Status s = Status.valueOf("ACTIVE");
        Status bad = Status.valueOf("active");
    }
}
```

**Line-by-line breakdown:**
- `Status.values()` — compiler generates this method; returns a **clone** of the internal array (safe to modify, but wasteful — cache the result if called repeatedly)
- `s.name()` — returns the String name of the constant (same as `toString()` by default)
- `s.ordinal()` — returns the position (0-based) in the declaration order; **don't persist ordinals** — reordering the enum breaks them
- `Status.valueOf("ACTIVE")` — the reverse of `name()`; useful for deserialization from JSON/DB, but beware the case sensitivity

## EnumSet — the fast bitset for enums

`EnumSet` is a `Set<Enum>` backed by a **bitmask** — each enum constant maps to a bit. This makes it the fastest `Set` implementation for enums (O(1) add/contains/remove, no hashing, no tree balancing).


**What this code does — step by step:**

1. Create an EnumSet
2. `EnumSet<Status> allStatuses = EnumSet.allOf(Status.class);` — every constant
3. `EnumSet<Status> none = EnumSet.noneOf(Status.class);` — empty set
4. `EnumSet<Status> range = EnumSet.range(Status.ACTIVE, Status.PENDING);` — ACTIVE, INACTIVE, PENDING
5. Bitwise operations — the killer feature
6. `EnumSet<Status> notDeleted = EnumSet.complementOf(deleted);` — ACTIVE, INACTIVE, PENDING
7. Set operations (all O(1) due to bitmask)
8. `EnumSet<Status> combined = EnumSet.copyOf(activeStatuses);` — copy
9. `combined.addAll(EnumSet.of(Status.DELETED));` — union
10. `combined.retainAll(EnumSet.of(Status.ACTIVE, Status.DELETED));` — intersection
11. `combined.removeAll(EnumSet.of(Status.ACTIVE));` — difference

The same code, clean:

```java
import java.util.EnumSet;

EnumSet<Status> activeStatuses = EnumSet.of(Status.ACTIVE, Status.PENDING);
EnumSet<Status> allStatuses = EnumSet.allOf(Status.class);
EnumSet<Status> none = EnumSet.noneOf(Status.class);
EnumSet<Status> range = EnumSet.range(Status.ACTIVE, Status.PENDING);

EnumSet<Status> deleted = EnumSet.of(Status.DELETED);
EnumSet<Status> notDeleted = EnumSet.complementOf(deleted);

EnumSet<Status> combined = EnumSet.copyOf(activeStatuses);
combined.addAll(EnumSet.of(Status.DELETED));
combined.retainAll(EnumSet.of(Status.ACTIVE, Status.DELETED));
combined.removeAll(EnumSet.of(Status.ACTIVE));
```

**Line-by-line breakdown:**
- `EnumSet.of(Status.ACTIVE, Status.PENDING)` — creates a set with those two constants; internally a `long` with bits 0 and 2 set (`0b0101`)
- `EnumSet.allOf(Status.class)` — all bits set; equivalent to `EnumSet.of(Status.values())` but cleaner
- `EnumSet.range(A, C)` — all constants between A and C inclusive (by ordinal order)
- `EnumSet.complementOf(deleted)` — flips all bits; O(1) complement
- The bitmask operations make `contains()`, `add()`, and `remove()` essentially bit operations — **no hashing, no comparison, no allocation**

**Why EnumSet beats HashSet:** | Operation | EnumSet | HashSet | |---|---|---| | `contains(x)` | Bit test (O(1)) | Hash + equals (O(1) avg, O(n) worst) | | Memory | 1 long for ≤64

constants | Hash table + Node objects | | GC pressure | Zero (no object per entry) | One Node per entry | | Iteration | Linear scan of bits | Hash table traversal |

## EnumMap — the fast map for enum keys

`EnumMap` uses the enum's ordinal as the array index — same bitmask advantage, but for key-value pairs:


**What this code does — step by step:**

1. Type-safe — keys must be the enum type
2. `int activeCount = counts.getOrDefault(Status.ACTIVE, 0);` — 150
3. `int deletedCount = counts.getOrDefault(Status.DELETED, 0);` — 0 (default)
4. Iteration order matches declaration order (not HashMap's hash-order)
5. ACTIVE: 150, PENDING: 23 — guaranteed declaration order

The same code, clean:

```java
import java.util.EnumMap;

public class Main {

    public static void main(String[] args) {

        EnumMap<Status, Integer> counts = new EnumMap<>(Status.class);
        counts.put(Status.ACTIVE, 150);
        counts.put(Status.PENDING, 23);

        int activeCount = counts.getOrDefault(Status.ACTIVE, 0);
        int deletedCount = counts.getOrDefault(Status.DELETED, 0);

        for (Map.Entry<Status, Integer> entry : counts.entrySet()) {
            System.out.println(entry.getKey() + ": " + entry.getValue());
        }
    }
}
```

**Line-by-line breakdown:**
- `new EnumMap<>(Status.class)` — allocates an array of size `Status.values().length`; nulls for unset entries
- `counts.put(Status.ACTIVE, 150)` — sets `array[Status.ACTIVE.ordinal()] = 150`; O(1)
- `counts.getOrDefault(Status.DELETED, 0)` — returns `array[ordinal]` or the default; O(1)
- Iteration is in **declaration order** (because it's array iteration) — unlike `HashMap` which has no order guarantee

## Abstract methods in enums — the strategy pattern

Each enum constant can **override an abstract method**, turning the enum into a strategy pattern without separate classes:

```java
public enum PaymentMethod {
    CREDIT_CARD {
        @Override
        public void process(BigDecimal amount) {
            gateway.chargeCard(amount);
        }
    },
    BANK_TRANSFER {
        @Override
        public void process(BigDecimal amount) {
            bank.initiateTransfer(amount, accountNumber);
        }
    },
    CRYPTO {
        @Override
        public void process(BigDecimal amount) {
            blockchain.transfer(walletAddress, amount);
        }
    };

    // Abstract method — each constant MUST implement it
    public abstract void process(BigDecimal amount);

    // Shared method — all constants inherit this
    public void processWithFee(BigDecimal amount, BigDecimal fee) {
        process(amount.add(fee));
    }
}

// Usage — clean, no switch statement needed
PaymentMethod method = PaymentMethod.valueOf(userChoice);
method.process(orderTotal);      // dispatches to the right implementation
```

**Line-by-line breakdown:**
- Each constant (`CREDIT_CARD`, `BANK_TRANSFER`, `CRYPTO`) is an **anonymous subclass** of `PaymentMethod` that overrides `process()`
- `public abstract void process(...)` — declared in the enum body; every constant must implement it or the code won't compile
- `processWithFee()` — a concrete shared method; all constants inherit it without overriding
- `method.process(orderTotal)` — polymorphic dispatch; no `switch` statement, no `if/else` chain

**Why this beats a switch:**
| Approach | Problem |
|---|---|
| `switch (method)` | Forgetting a case → silent default; adding a new constant doesn't cause a compile error |
| Enum with abstract method | Adding a new constant without implementing the method → **compile error**; impossible to forget |

## Instance fields and constructors in enums

public enum HttpStatus {
    OK(200, "Success"),
    NOT_FOUND(404, "Not Found"),
```java
    INTERNAL_SERVER_ERROR(500, "Internal Server Error");

    private final int code;
    private final String message;

    // Constructor — called once per constant; PRIVATE by default
    HttpStatus(int code, String message) {
        this.code = code;
        this.message = message;
    }

    public int getCode() { return code; }
    public String getMessage() { return message; }

    // Lookup by code — the "reverse map" pattern
    private static final Map<Integer, HttpStatus> BY_CODE =
```
        Arrays.stream(values()).collect(Collectors.toMap(HttpStatus::getCode, s -> s));

    public static HttpStatus fromCode(int code) {
        return BY_CODE.getOrDefault(code, INTERNAL_SERVER_ERROR);
    }
}

**Line-by-line breakdown:**
- `HttpStatus(200, "Success")` — this is a **constructor call** inside the enum declaration; equivalent to `new HttpStatus(200, "Success")`
- `private final int code` — enum constants are `static final` by default; these fields are set once in the constructor and never change
- `private static final Map<Integer, HttpStatus> BY_CODE` — built once at class load time; provides O(1) reverse lookup
- `Arrays.stream(values()).collect(...)` — builds the reverse map from all constants; a clean one-liner

## Comparing enums: == vs .equals()

```java
Status a = Status.ACTIVE;
Status b = Status.ACTIVE;

// == is correct and preferred for enums (they're singletons)
if (a == b) { /* always true for same constant */ }

// .equals() works too but is redundant (and may be overridden by a custom equals — rare but possible)
if (a.equals(b)) { /* also true, but slower and unnecessary */ }
```

<!-- why -->
**What this code shows:**

- Uses conditionals.

**Rule:** use `==` for enum comparison. It's null-safe (won't throw NPE if left side is null), faster (no method call), and semantically correct (enums are singletons).

## Real-world scenarios

**Scenario 1 — Order status with lifecycle enforcement:**

**What this code does — step by step:**

1. Usage — the state machine is the enum itself
2. `status = status.next();` — CONFIRMED. SHIPPED. DELIVERED
3. `status = next();` — THROWS IllegalStateException

The same code, clean:

```java
public enum OrderStatus {
    CREATED {
        @Override public OrderStatus next() { return CONFIRMED; }
    },
    CONFIRMED {
        @Override public OrderStatus next() { return SHIPPED; }
    },
    SHIPPED {
        @Override public OrderStatus next() { return DELIVERED; }
    },
    DELIVERED {
        @Override public OrderStatus next() { throw new IllegalStateException("Already delivered"); }
    };

    public abstract OrderStatus next();
}

OrderStatus status = OrderStatus.CREATED;
status = status.next();
status = status.next();
status = status.next();
status = next();
```

<!-- why -->


**Scenario 2 — Feature flags using EnumSet:**
```java
public enum Feature { DARK_MODE, BETA_FEATURES, ANALYTICS, NOTIFICATIONS }
```

<!-- why -->
**What this code shows:**
- Defines `OrderStatus` with methods `next()`.
- Uses an `enum`.

<!-- why -->
**What this code shows:**

- Defines `Feature`.
- Uses an `enum`.

EnumSet<Feature> enabledFeatures = EnumSet.of(Feature.DARK_MODE, Feature.ANALYTICS);

```java
// Check in templates/controllers
if (enabledFeatures.contains(Feature.DARK_MODE)) {
    // show dark mode toggle
}
```

**Scenario 3 — Permission matrix using EnumMap:**

<!-- why -->
**What this code shows:**

- Uses conditionals.

EnumMap<Role, EnumSet<Permission>> permissions = new EnumMap<>(Role.class);
```java
permissions.put(Role.ADMIN, EnumSet.allOf(Permission.class));
permissions.put(Role.USER, EnumSet.of(Permission.READ, Permission.WRITE));
permissions.put(Role.VIEWER, EnumSet.of(Permission.READ));

// Check permission
```
EnumSet<Permission> userPerms = permissions.getOrDefault(Role.USER, EnumSet.noneOf(Permission.class));
```java
if (userPerms.contains(Permission.DELETE)) { /* denied */ }
```

<!-- why -->
**What this code shows:**

- Uses conditionals.

## Common mistakes

| Mistake | Why it's wrong | Fix |
|---|---|---|
| Using `ordinal()` as a key or DB value | Reordering enum constants breaks ordinals | Use `name()` or a dedicated code field |
| `valueOf("active")` — case mismatch | `valueOf` is case-sensitive; throws `IllegalArgumentException` | Use `name().equalsIgnoreCase()` or handle the exception |
| Using `switch` instead of abstract methods | Forgetting a case compiles with `default`; adding constants doesn't force updates | Use abstract methods — missing implementation = compile error |
| Using `HashSet<Status>` | Wasteful — hashing + object overhead for a type that fits in a `long` | Use `EnumSet.of(...)` instead |
| Using `HashMap<Status, V>` | Same overhead — array index would be faster | Use `new EnumMap<>(Status.class)` instead |
| `== null || enum.equals(other)` | Enum comparison should be `==`; `.equals()` is redundant | Use `enum == other` (null-safe on the left side) |

## Key takeaways

- `values()` returns all constants (cache it); `valueOf(String)` converts name to constant (case-sensitive).
- `EnumSet` is a bitmask-backed `Set` — O(1) everything, zero GC pressure, the fastest `Set` for enums.
- `EnumMap` uses ordinals as array indices — O(1), declaration-ordered iteration.
- Abstract methods in enums make each constant a strategy — adding a constant without implementing the method is a compile error (impossible to forget).
- Use `==` for enum comparison; never use `ordinal()` as a persisted or external key.

**Official docs:** [Enum tutorial](https://docs.oracle.com/javase/tutorial/java/javaOO/enum.html) · [EnumSet API](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/EnumSet.html) · [EnumMap API](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/EnumMap.html)

## References

- [W3Schools — Java Tutorial](https://www.w3schools.com/java/)
- [Oracle — The Java™ Tutorials](https://docs.oracle.com/javase/tutorial/)
