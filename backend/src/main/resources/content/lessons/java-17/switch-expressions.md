---
title: Switch Expressions — Modern Switch That Returns Values
summary: What switch expressions are, arrow syntax, yield keyword, exhaustive matching, how they replace if-else chains, and how organizations use them.
order: 6
minutes: 20
topics: [switch-expression, arrow-syntax, yield, java17]
docs:
  - https://docs.oracle.com/en/java/javase/17/language/switch-expressions.html
---
# Switch Expressions — Modern Switch That Returns Values

## Beginner mental model

Think of a switch expression like a vending machine. You enter one choice, and the machine gives you back one item. The old `switch` statement was more like a row of doors: you had to write `break` to stop yourself from walking into the next room. The new form always gives one value and never falls through.

## The Concept, From Zero

The old `switch` statement had problems:
- Needed `break` after each case (otherwise it "falls through")
- Couldn't return a value
- Easy to forget `break` and introduce bugs

Java 14 introduced **switch expressions** — a modern, safer alternative:

```java
// OLD: switch statement (fall-through bugs, no return value)
String dayType;
switch (day) {
    case "MONDAY":
    case "TUESDAY":
    case "WEDNESDAY":
    case "THURSDAY":
    case "FRIDAY":
        dayType = "Weekday";
        break;
    case "SATURDAY":
    case "SUNDAY":
        dayType = "Weekend";
        break;
    default:
        throw new IllegalArgumentException("Invalid day: " + day);
}

// NEW: switch expression (no fall-through, returns a value)
String dayType = switch (day) {
    case "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY" -> "Weekday";
    case "SATURDAY", "SUNDAY" -> "Weekend";
};
```

<!-- why -->
**What this code shows:**

- Uses lambda expressions.
- Uses switch branching.

---

## Arrow Syntax vs Colon Syntax

```java
public class Main {
    public static void main(String[] args) {
        String input = "A";

        // Arrow syntax (Java 14+) — no fall-through, concise
        String result = switch (input) {
            case "A" -> "Alpha";
            case "B" -> "Beta";
            case "C" -> "Gamma";
            default -> "Unknown";
        };

        // Arrow with block and yield
        int code = switch (input) {
            case "A" -> {
                System.out.println("Processing A");
                yield 1;  // yield returns a value from the block
            }
            case "B" -> {
                System.out.println("Processing B");
                yield 2;
            }
            default -> 0;
        };

        System.out.println(result + " -> " + code);
    }
}
```

<!-- why -->
**What this code shows:**

- Defines `Main` with methods `main()`.
- Uses lambda expressions.
- Uses switch branching.
- When run, it prints: “Processing A”, “Processing B”

---

## Line-by-Line Walkthrough


**What this code does — step by step:**

1. Line 1: Basic switch expression
2. No default needed if compiler can prove exhaustiveness (sealed types). For String, compiler requires default
3. Line 2: Switch expression with yield (multi-statement)
4. `yield (int) amount;` — yield returns the value
5. Line 3: Null-safe switch
6. Line 4: Complex decision logic
7. Line 5: Using switch expressions
8. Line 6: Using yield
9. Line 7: Null-safe
10. `System.out.println(nullable(null));` — "null value"
11. `System.out.println(nullable("A"));` — "Alpha"
12. Line 8: Complex routing
13. `System.out.println(route(request));` — "User list"

The same code, clean:

```java
import java.util.*;

public class SwitchExpressionsDemo {
    static String getDayType(String day) {
        return switch (day) {
            case "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY" -> "Weekday";
            case "SATURDAY", "SUNDAY" -> "Weekend";
            default -> throw new IllegalArgumentException("Unknown day: " + day);
        };
    }

    static int processOrder(String type, double amount) {
        return switch (type) {
            case "STANDARD" -> {
                System.out.println("Standard order: $" + amount);
                yield (int) amount;
            }
            case "PREMIUM" -> {
                int discounted = (int) (amount * 0.9);
                System.out.println("Premium discount: $" + discounted);
                yield discounted;
            }
            case "BULK" -> {
                int bulkPrice = (int) (amount * 0.75);
                System.out.println("Bulk discount: $" + bulkPrice);
                yield bulkPrice;
            }
            default -> throw new IllegalArgumentException("Unknown type: " + type);
        };
    }

    static String nullable(String input) {
        return switch (input) {
            case null -> "null value";
            case "A" -> "Alpha";
            case "B" -> "Beta";
            default -> "Unknown";
        };
    }

    record HttpRequest(String method, String path, boolean authenticated) {}

    static String route(HttpRequest request) {
        return switch (request.method()) {
            case "GET" -> switch (request.path()) {
                case "/" -> "Home page";
                case "/api/users" -> "User list";
                case "/api/health" -> "Health check";
                default -> "Not found";
            };
            case "POST" -> switch (request.path()) {
                case "/api/users" -> request.authenticated() ? "Create user" : "Unauthorized";
                case "/api/login" -> "Login";
                default -> "Not found";
            };
            case "DELETE" -> switch (request.path()) {
                case String p when p.startsWith("/api/users/") -> "Delete user " + p.substring(11);
                default -> "Not found";
            };
            default -> "Method not allowed";
        };
    }

    public static void main(String[] args) {
        for (String day : List.of("MONDAY", "SATURDAY", "WEDNESDAY")) {
            System.out.println(day + ": " + getDayType(day));
        }

        System.out.println("Standard: " + processOrder("STANDARD", 100));
        System.out.println("Premium: " + processOrder("PREMIUM", 100));
        System.out.println("Bulk: " + processOrder("BULK", 100));

        System.out.println(nullable(null));
        System.out.println(nullable("A"));

        var request = new HttpRequest("GET", "/api/users", true);
        System.out.println(route(request));
    }
}
```

<!-- why -->
**What this code shows:**

- Defines `SwitchExpressionsDemo` and `HttpRequest` with 5 methods.
- Uses lambda expressions.
- Uses a `record`.
- Uses local type inference with `var`.

---

## Real-World Scenarios

### Scenario 1: Status code mapping

```java
public String statusMessage(int code) {
    return switch (code) {
        case 200 -> "OK";
        case 201 -> "Created";
        case 400 -> "Bad Request";
        case 401 -> "Unauthorized";
        case 403 -> "Forbidden";
        case 404 -> "Not Found";
        case 500 -> "Internal Server Error";
        default -> "Unknown status: " + code;
    };
}
```

<!-- why -->
**What this code shows:**

- Uses lambda expressions.
- Uses switch branching.

### Scenario 2: State machine transitions

```java
record Transition(String from, String to, String event) {}

public String nextState(String current, String event) {
    return switch (new Transition(current, "", event)) {
        case Transition t when t.event().equals("SUBMIT") -> "PENDING";
        case Transition t when t.event().equals("APPROVE") -> "APPROVED";
        case Transition t when t.event().equals("REJECT") -> "REJECTED";
        case Transition t when t.event().equals("CANCEL") -> "CANCELLED";
        default -> current;
    };
}
```

<!-- why -->
**What this code shows:**

- Defines `Transition` with methods `nextState()`.
- Uses lambda expressions.
- Uses a `record`.
- Uses switch branching.

---

## Common Mistakes

| Mistake | Problem | Fix |
|---------|---------|-----|
| Using `break` with arrow syntax | Unnecessary and confusing | Arrow syntax doesn't fall through |
| Forgetting `yield` in block arrow | Block must yield a value | Add `yield value;` at end of block |
| Not handling all cases | Compilation error for expressions | Add `default` or ensure exhaustiveness |
| Using `->` with old fall-through semantics | Confusing | Use `:` syntax if you need fall-through |

## References

- [GeeksforGeeks — Java](https://www.geeksforgeeks.org/java/java/)
- [Oracle — official JDK documentation](https://docs.oracle.com/en/java/javase/17/docs/api/)
