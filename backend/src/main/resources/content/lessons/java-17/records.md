---
title: Records — Immutable Data Classes in One Line
summary: What records are, how they replace POJOs, canonical constructors, compact constructors, validation, and how organizations use them for DTOs, value objects, and domain models.
order: 3
minutes: 28
topics: [records, immutable-data, value-objects, dto, java17]
docs:
  - https://docs.oracle.com/en/java/javase/17/language/records.html
  - https://openjdk.org/jeps/395
---
# Records — Immutable Data Classes in One Line

## Beginner mental model

Think of a record like a sealed shipping label. It states the exact fields, they cannot change after printing, and anyone can read them with a method named after the field. You write one line, and Java writes the constructor, the readers, `equals`, `hashCode` and `toString` for you.

## The Concept, From Zero

Before Java 16, creating a simple data class required dozens of lines of boilerplate:

```java
// OLD WAY: A simple Point class
public final class Point {
    private final int x;
    private final int y;

    public Point(int x, int y) { this.x = x; this.y = y; }
    public int x() { return x; }
    public int y() { return y; }

    @Override public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof Point)) return false;
        Point p = (Point) o;
        return x == p.x && y == p.y;
    }

    @Override public int hashCode() { return Objects.hash(x, y); }

    @Override public String toString() { return "Point[x=" + x + ", y=" + y + "]"; }
}
```

<!-- why -->
**What this code shows:**

- Defines `Point` with 5 methods.
- Uses conditionals.

**Records** reduce this to one line:
```java

// JAVA 16+: Same thing in one line
public record Point(int x, int y) {}
```

The compiler automatically generates:
- **Constructor** with all fields (canonical constructor)
- **Getter methods** named after fields (`x()`, `y()` — NOT `getX()`, `getY()`)
- **equals()** and **hashCode()** based on all fields
- **toString()** with field names and values

Records are **immutable** — all fields are `private final`.

---

## Anatomy of a Record


**What this code does — step by step:**

1. `String name,` — component — becomes a private final field
2. `String department,` — component
3. `double salary` — component
4. This is the compact constructor — validation only. The compiler generates the assignment
5. `this.department = department.toUpperCase();` — transform!
6. Custom method
7. Static factory method

The same code, clean:

```java
public record Employee(
    String name,
    String department,
    double salary
) {
    public Employee {
        Objects.requireNonNull(name, "Name cannot be null");
        if (salary < 0) throw new IllegalArgumentException("Salary cannot be negative");
        this.department = department.toUpperCase();
    }

    public boolean isHighEarner() {
        return salary > 100000;
    }

    public static Employee of(String name, String dept, double salary) {
        return new Employee(name, dept, salary);
    }
}
```

<!-- why -->
**What this code shows:**

- Defines `Employee` with methods `isHighEarner()`, `of()`.
- Uses a `record`.
- Uses conditionals.

---

## Line-by-Line Walkthrough


**What this code does — step by step:**

1. Line 1: Simple record
2. Line 2: Record with validation
3. `address = address.toLowerCase();` — normalize the parameter in a compact constructor
4. Line 3: Record with computed components
5. Compact constructor — validation + normalization
6. `currency = currency.toUpperCase();` — always uppercase
7. Custom factory
8. Arithmetic (returns new record — immutable)
9. Line 4: Record implementing interfaces
10. Line 5: Nested records
11. Line 6: Creating and using records
12. `System.out.println(coord.latitude());` — 40.7128
13. `System.out.println(coord);` — Coordinate[latitude=40.7128, longitude=-74.006]
14. Line 7: Records work with collections and streams
15. [Person[name=Alice, age=30], Person[name=Bob, age=25], Person[name=Carol, age=35]]
16. Line 8: Records as map keys (equals/hashCode auto-generated)
17. `double price = prices.get(new Coordinate(40.7128, -74.0060));` — works!
18. Line 9: Record in pattern matching (Java 17+)
19. `if (obj instanceof Email email) {` — pattern matching
20. `System.out.println("Email: " + email.address());` — "alice@example.com"
21. Line 10: Validation example

The same code, clean:

```java
import java.util.*;
import java.util.stream.*;

public class RecordsDemo {
    record Coordinate(double latitude, double longitude) {}

    record Email(String address) {
        public Email {
            Objects.requireNonNull(address);
            if (!address.contains("@")) {
                throw new IllegalArgumentException("Invalid email: " + address);
            }
            address = address.toLowerCase();
        }
    }

    record Money(double amount, String currency) {
        public Money {
            if (amount < 0) throw new IllegalArgumentException("Amount cannot be negative");
            currency = currency.toUpperCase();
        }

        public static Money of(double amount, String currency) {
            return new Money(amount, currency);
        }

        public Money add(Money other) {
            if (!this.currency.equals(other.currency)) {
                throw new IllegalArgumentException("Currency mismatch");
            }
            return new Money(this.amount + other.amount, this.currency);
        }
    }

    record Person(String name, int age) implements Comparable<Person> {
        @Override
        public int compareTo(Person other) {
            return Integer.compare(this.age, other.age);
        }
    }

    record Address(String street, String city, String zip) {}
    record User(String name, Email email, Address address) {}

    public static void main(String[] args) {
        var coord = new Coordinate(40.7128, -74.0060);
        System.out.println(coord.latitude());
        System.out.println(coord);

        var people = List.of(
            new Person("Alice", 30),
            new Person("Bob", 25),
            new Person("Carol", 35)
        );

        var sortedByName = people.stream()
            .sorted(Comparator.comparing(Person::name))
            .toList();

        var prices = new LinkedHashMap<Coordinate, Double>();
        prices.put(new Coordinate(40.7128, -74.0060), 100.0);
        double price = prices.get(new Coordinate(40.7128, -74.0060));

        Object obj = new Email("ALICE@EXAMPLE.COM");
        if (obj instanceof Email email) {
            System.out.println("Email: " + email.address());
        }

        try {
            new Email("invalid-email");
        } catch (IllegalArgumentException e) {
            System.out.println("Validation caught: " + e.getMessage());
        }
    }
}
```

<!-- why -->
**What this code shows:**

- Defines `RecordsDemo` and `Coordinate` and 5 more type(s) with 4 methods.
- Uses the Streams API to process data declaratively.
- Uses exception handling with try/catch.
- Uses method references.

---

## Real-World Scenarios

### Scenario 1: API DTOs (Data Transfer Objects)

```java
// Before Java 16: 50+ lines per DTO with Lombok or manual boilerplate
// After: 1 line each

record CreateUserRequest(String name, String email, String password) {}
record UserResponse(String id, String name, String email, Instant createdAt) {}
```

<!-- why -->
**What this code shows:**

- Defines `CreateUserRequest` and `UserResponse`.
- Uses a `record`.

record ApiResponse<T>(boolean success, String message, T data) {}

// Usage
public ApiResponse<UserResponse> createUser(CreateUserRequest request) {
    var user = userService.create(request.name(), request.email(), request.password());
    return new ApiResponse<>(true, "User created", toResponse(user));
}

### Scenario 2: Domain value objects

```java
record Money(BigDecimal amount, Currency currency) {
    public Money {
        Objects.requireNonNull(amount);
        Objects.requireNonNull(currency);
    }

    public Money convert(Currency target, BigDecimal rate) {
        return new Money(amount.multiply(rate), target);
    }

    public static Money usd(BigDecimal amount) {
        return new Money(amount, Currency.getInstance("USD"));
    }
}

// No accidental mutation — ever
Money price = Money.usd(new BigDecimal("29.99"));
// price.amount().add(...) would need reassignment, which isn't possible
```

<!-- why -->
**What this code shows:**

- Defines `Money` with methods `convert()`, `usd()`.
- Uses a `record`.
- Uses `BigDecimal` for exact decimal math.

### Scenario 3: Event sourcing

record OrderCreated(String orderId, String customerId, List<String> items, Instant timestamp) {}
```java
record OrderShipped(String orderId, String trackingNumber, Instant timestamp) {}
record OrderCancelled(String orderId, String reason, Instant timestamp) {}

// Sealed interface for all order events (Java 17)
sealed interface OrderEvent permits OrderCreated, OrderShipped, OrderCancelled {}

// Pattern matching in switch (Java 17)
String describeEvent(OrderEvent event) {
    return switch (event) {
        case OrderCreated e  -> "New order " + e.orderId() + " with " + e.items().size() + " items";
        case OrderShipped e  -> "Order " + e.orderId() + " shipped via " + e.trackingNumber();
        case OrderCancelled e -> "Order " + e.orderId() + " cancelled: " + e.reason();
    };
}
```

<!-- why -->
**What this code shows:**

- Defines `OrderShipped` and `OrderCancelled` and 1 more type(s).
- Uses lambda expressions.
- Uses a `record`.
- Uses an interface.

---

## Common Mistakes

| Mistake | Problem | Fix |
|---------|---------|-----|
| Using `getX()` instead of `x()` | Records use `fieldName()` not `getField()` | Use `record.field()` syntax |
| Trying to extend a record | Records are implicitly `final` | Use composition instead |
| Mutable field in record | Records are immutable by design | Use arrays/collections defensively |
| Using `this.field =` in compact constructor | Can only assign (not `this.field =` for primitives) | Use `this.field = value;` in compact constructor |
| Records with only one field | Valid but unusual | Consider if a simple class is better |

## References

- [GeeksforGeeks — Java](https://www.geeksforgeeks.org/java/java/)
- [Oracle — official JDK documentation](https://docs.oracle.com/en/java/javase/17/docs/api/)
