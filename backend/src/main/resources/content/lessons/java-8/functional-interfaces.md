---
title: Functional Interfaces — The Contracts Behind Lambdas
summary: What functional interfaces are, @FunctionalInterface, the java.util.function package, creating custom ones, and how they power the entire Streams API.
order: 2
minutes: 25
topics: [functional-interface, @functionalinterface, predicate, consumer, supplier, function, java8]
docs:
  - https://docs.oracle.com/javase/8/docs/api/java/util/function/package-summary.html
---
# Functional Interfaces — The Contracts Behind Lambdas


## In plain words

What functional interfaces are, @FunctionalInterface, the java.util.function package, creating custom ones, and how they power the entire Streams API.

## The Concept, From Zero

A **functional interface** is an interface with exactly **one abstract method** (SAM — Single Abstract Method). This is what makes lambdas work in Java — a lambda expression is simply a concise implementation of a functional interface.

```java
// This is a functional interface — one abstract method
@FunctionalInterface
public interface StringProcessor {
    String process(String input);  // exactly one abstract method
}

// Lambda implements the functional interface
StringProcessor upper = s -> s.toUpperCase();
StringProcessor trim = s -> s.trim();
String result = upper.process("hello");  // "HELLO"
```

**Why not just use interfaces with default methods?** Java 8 added default methods to interfaces. But a functional interface has exactly ONE abstract method — default methods don't count.

<!-- why -->
**What this code shows:**

- Defines `StringProcessor`.
- Uses lambda expressions.
- Uses an interface.
- Uses interface implementation.

---

## The java.util.function Package

Java 8 provides a library of built-in functional interfaces. Learn these — they cover 90% of use cases:

### Predicate<T> — Tests a condition (T -> boolean)
Predicate<String> isLong = s -> s.length() > 10;
Predicate<Integer> isEven = n -> n % 2 == 0;

// Combining predicates
Predicate<String> isLongAndContainsA = isLong.and(s -> s.contains("a"));
Predicate<String> isLongOrContainsA = isLong.or(s -> s.contains("a"));
Predicate<String> isNotLong = isLong.negate();

### Consumer<T> — Performs an action (T -> void)
Consumer<String> printer = System.out::println;
Consumer<String> logger = msg -> log.info("Message: {}", msg);

// Chaining consumers
Consumer<String> printAndLog = printer.andThen(logger);
```java
printAndLog.accept("Hello");  // prints "Hello" then logs it
```

### Supplier<T> — Produces a value (() -> T)
Supplier<List<String>> listFactory = ArrayList::new;
Supplier<LocalDateTime> timestamp = LocalDateTime::now;

// Lazy initialization
Supplier<ExpensiveObject> lazy = () -> new ExpensiveObject();
```java
// Object is only created when .get() is called
ExpensiveObject obj = lazy.get();
```

### Function<T,R> — Transforms a value (T -> R)
Function<String, Integer> toLength = String::length;
Function<Employee, String> getName = Employee::getName;

// Composition
Function<String, String> trim = String::trim;
Function<String, String> upper = String::toUpperCase;
```java
Function<String, String> trimAndUpper = trim.andThen(upper);
// trimAndUpper.apply("  hello  ") -> "HELLO"
```

<!-- why -->
**What this code shows:**

- Uses lambda expressions.
- Uses generics.

Function<String, Integer> parse = Integer::parseInt;
Function<Integer, String> backToString = Object::toString;
```java
Function<String, String> roundTrip = parse.andThen(backToString);
```

<!-- why -->
**What this code shows:**

- Uses generics.

### UnaryOperator<T> — Transforms same type (T -> T)
UnaryOperator<String> toUpper = String::toUpperCase;
UnaryOperator<List<String>> sort = list -> {
    list.sort(Comparator.naturalOrder());
    return list;
};

### BinaryOperator<T> — Combines two values ((T,T) -> T)
BinaryOperator<Integer> add = Integer::sum;
BinaryOperator<String> concat = (a, b) -> a + b;

// Useful with reduce
int total = numbers.stream().reduce(0, Integer::sum);

---

## Line-by-Line Walkthrough


**What this code does — step by step:**

1. Line 1: Define a custom functional interface
2. Only one abstract method allowed
3. Line 2: Define a transformation pipeline interface
4. Default methods are fine — they don't count as abstract methods
5. Line 3: Use Predicate for filtering
6. `.filter(startsWithA.or(longerThan3))` — Combine predicates
7. ["Alice", "Charlie", "David"] — "Bob" and "Eve" filtered out
8. Line 4: Use Function for mapping
9. `Function.identity(),` — key: the string itself
10. `nameLength` — value: its length
11. {Alice=5, Bob=3, Charlie=7, David=5, Eve=3}
12. Line 5: Use Supplier for lazy creation
13. Map created only when needed
14. Line 6: Use Consumer for side effects
15. [AUDIT] 2024-01-15T10:30:00Z - User login
16. Line 7: Custom retry policy using our functional interface
17. true — it's a connection error and attempt < 3

The same code, clean:

```java
import java.util.function.*;
import java.util.*;

public class FunctionalInterfaceDemo {
    @FunctionalInterface
    interface RetryPolicy {
        boolean shouldRetry(int attempt, Exception cause);
    }

    @FunctionalInterface
    interface Transformer<I, O> {
        O transform(I input);

        default Transformer<I, O> andThen(Transformer<O, ?> after) {
            return input -> after.transform(this.transform(input));
        }
    }

    public static void main(String[] args) {
        List<String> names = List.of("Alice", "Bob", "Charlie", "David", "Eve");

        Predicate<String> startsWithA = name -> name.startsWith("A");
        Predicate<String> longerThan3 = name -> name.length() > 3;

        List<String> result = names.stream()
            .filter(startsWithA.or(longerThan3))
            .toList();

        Function<String, Integer> nameLength = String::length;
        Map<String, Integer> nameLengths = names.stream()
            .collect(java.util.stream.Collectors.toMap(
                Function.identity(),
                nameLength
            ));

        Supplier<Map<String, List<String>>> cacheFactory = HashMap::new;
        Map<String, List<String>> cache = cacheFactory.get();

        Consumer<String> auditLog = action ->
            System.out.println("[AUDIT] " + java.time.Instant.now() + " - " + action);

        auditLog.accept("User login");

        RetryPolicy retryOnConnectionError = (attempt, cause) ->
            cause.getMessage().contains("Connection") && attempt < 3;

        boolean shouldRetry = retryOnConnectionError.shouldRetry(2,
            new RuntimeException("Connection refused"));
    }
}
```

<!-- why -->
**What this code shows:**

- Defines `FunctionalInterfaceDemo` and `RetryPolicy` and 1 more type(s) with methods `main()`.
- Uses the Streams API to process data declaratively.
- Uses lambda expressions.
- Uses method references.

---

## Real-World Scenarios

### Scenario 1: Strategy pattern with functional interfaces

```java
// Instead of creating a class hierarchy for pricing strategies
public interface PricingStrategy {
    double calculatePrice(Order order);
}

// Use functional interfaces directly
```

<!-- why -->
**What this code shows:**

- Defines `PricingStrategy`.
- Uses an interface.

Map<String, Function<Order, Double>> pricingStrategies = Map.of(
    "STANDARD",  order -> order.basePrice(),
    "PREMIUM",   order -> order.basePrice() * 0.9,       // 10% discount
    "BULK",      order -> order.basePrice() * 0.75        // 25% discount
```java
);

public double getPrice(Order order, String tier) {
    Function<Order, Double> strategy = pricingStrategies.get(tier);
    return strategy.apply(order);
}
```

<!-- why -->
**What this code shows:**

- Uses generics.

### Scenario 2: Configurable validation

public class ValidationBuilder<T> {
    private final List<Predicate<T>> checks = new ArrayList<>();
    private final List<String> messages = new ArrayList<>();

    public ValidationBuilder<T> check(Predicate<T> condition, String message) {
        checks.add(condition);
        messages.add(message);
        return this;
    }

    public List<String> validate(T value) {
        List<String> errors = new ArrayList<>();
        for (int i = 0; i < checks.size(); i++) {
            if (!checks.get(i).test(value)) {
                errors.add(messages.get(i));
            }
        }
        return errors;
    }
}

// Usage
var validator = new ValidationBuilder<User>()
    .check(u -> u.name() != null, "Name is required")
    .check(u -> u.age() >= 18, "Must be at least 18")
```java
    .check(u -> u.email().contains("@"), "Invalid email");
```

<!-- why -->
**What this code shows:**

- Uses lambda expressions.

List<String> errors = validator.validate(user);

---

## Common Mistakes

| Mistake | Problem | Fix |
|---------|---------|-----|
| Multiple abstract methods | Not a functional interface | Ensure exactly one abstract method |
| Confusing Function and Supplier | Function takes arg, Supplier doesn't | `Function<T,R>` vs `Supplier<T>` |
| Forgetting composition | Writing nested lambdas | Use `.andThen()` / `.compose()` |
| Boxing overhead | `Function<Integer, Integer>` uses autoboxing | Use `IntFunction`, `IntUnaryOperator` for primitives |

## References

- [GeeksforGeeks — Java](https://www.geeksforgeeks.org/java/java/)
- [Oracle — official JDK documentation](https://docs.oracle.com/javase/8/docs/api/)
