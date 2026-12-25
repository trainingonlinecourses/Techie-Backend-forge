---
title: Structured Concurrency — Clean Task Management
summary: What structured concurrency is, how it replaces raw ExecutorService, shutdown scopes, how organizations manage concurrent tasks safely, and error propagation.
order: 1
minutes: 30
topics: [structured-concurrency, shutdown-scope, task-group, jep533, java26]
docs:
  - https://openjdk.org/jeps/533
---
# Structured Concurrency — Clean Task Management

Structured concurrency is still a preview API. Java 26 shipped the sixth preview (JEP 525) and Java 27 ships the seventh (JEP 533). The API changed across previews: `StructuredTaskScope.open(...)` and joiners such as `Joiner.allSuccessfulOrThrow()` replace older `ShutdownOnFailure` helpers. Check the Java 27 lesson for the current API.

## Beginner mental model

Think of structured concurrency like a project manager who hands work to a team. The manager waits until every task is finished or cancelled before the project closes. No worker is left running alone after the answer is ready.

## The Concept, From Zero

When you launch concurrent tasks, you need to:
1. **Start** them
2. **Wait** for them to complete
3. **Handle** failures
4. **Clean up** resources

Before structured concurrency, this was error-prone:

```java
// OLD: Easy to forget cleanup, hard to propagate errors
ExecutorService executor = Executors.newFixedThreadPool(10);
```
CompletableFuture<User> userFuture = CompletableFuture.supplyAsync(() -> fetchUser(id), executor);
CompletableFuture<List<Order>> ordersFuture = CompletableFuture.supplyAsync(() -> fetchOrders(id), executor);
CompletableFuture<Profile> profileFuture = CompletableFuture.supplyAsync(() -> fetchProfile(id), executor);

// What if one fails? Others keep running...
// What if we forget executor.shutdown()? Resource leak...

**Structured concurrency** ties task lifetimes to a scope. When the scope ends, all tasks are guaranteed to complete (or be cancelled):


**What this code does — step by step:**

1. JAVA 21+: Clean, structured, no resource leaks
2. `scope.join();` — Wait for all tasks
3. `scope.throwIfFailed();` — Propagate any error
4. All tasks completed successfully
5. Scope automatically shuts down — no resource leak

The same code, clean:

```java
try (var scope = new StructuredTaskScope.ShutdownOnFailure()) {
    var userTask = scope.fork(() -> fetchUser(id));
    var ordersTask = scope.fork(() -> fetchOrders(id));
    var profileTask = scope.fork(() -> fetchProfile(id));

    scope.join();
    scope.throwIfFailed();

    return new Dashboard(userTask.get(), ordersTask.get(), profileTask.get());
}
```

<!-- why -->
**What this code shows:**

- Uses lambda expressions.
- Uses local type inference with `var`.

---

## Shutdown Strategies

```java
// ShutdownOnFailure: If ANY task fails, cancel all others
try (var scope = new StructuredTaskScope.ShutdownOnFailure()) {
    scope.fork(() -> fetchUser(id));
    scope.fork(() -> fetchOrders(id));
    scope.join().throwIfFailed();
}

// ShutdownOnSuccess: If ANY task succeeds, cancel the rest
```

<!-- why -->
**What this code shows:**

- Uses lambda expressions.
- Uses local type inference with `var`.

try (var scope = new StructuredTaskScope.ShutdownOnSuccess<String>()) {
    scope.fork(() -> serviceA.call());
    scope.fork(() -> serviceB.call());
    scope.fork(() -> serviceC.call());
    scope.join().throwIfFailed();
    String fastest = scope.result();  // first successful result
}

---

## Line-by-Line Walkthrough


**What this code does — step by step:**

1. Line 1: Simple structured concurrency — parallel fetches
2. Line 2: Create a scope — ShutdownOnFailure means: if any task fails, cancel all
3. Line 3: Fork tasks — each gets its own virtual thread
4. Simulate HTTP call
5. Line 4: Wait for all tasks to complete
6. Line 5: Check if any task failed — if so, propagate the error
7. Line 6: All tasks succeeded — extract results
8. Line 7: Scope ends here — all tasks are guaranteed complete
9. Line 8: ShutdownOnSuccess — race multiple services, use the fastest
10. `return "Response from Service B";` — This wins!
11. `return scope.result();` — "Response from Service B"
12. Line 9: Error propagation — one task fails, all cancelled
13. `scope.throwIfFailed();` — throws RuntimeException from task 2
14. `System.out.println("Caught: " + e.getMessage());` — "Task 2 failed!"
15. Line 10: Test parallel fetch
16. Line 11: Test race
17. Line 12: Test failure propagation

The same code, clean:

```java
import java.net.http.*;
import java.net.URI;
import java.time.Duration;
import java.util.concurrent.*;
import java.util.concurrent.StructuredTaskScope;

public class StructuredConcurrencyDemo {
    private static final HttpClient client = HttpClient.newHttpClient();

    static record Dashboard(User user, Profile profile, List<Order> orders) {}
    record User(String id, String name) {}
    record Profile(String bio, String avatar) {}
    record Order(String id, double total) {}

    static Dashboard fetchDashboard(String userId) throws Exception {
        try (var scope = new StructuredTaskScope.ShutdownOnFailure()) {

            StructuredTaskScope.Subtask<User> userTask = scope.fork(() -> {
                Thread.sleep(Duration.ofMillis(100));
                return new User(userId, "Alice");
            });

            StructuredTaskScope.Subtask<Profile> profileTask = scope.fork(() -> {
                Thread.sleep(Duration.ofMillis(150));
                return new Profile("Software Engineer", "avatar.jpg");
            });

            StructuredTaskScope.Subtask<List<Order>> ordersTask = scope.fork(() -> {
                Thread.sleep(Duration.ofMillis(200));
                return java.util.List.of(
                    new Order("ORD-1", 99.99),
                    new Order("ORD-2", 49.99)
                );
            });

            scope.join();

            scope.throwIfFailed();

            return new Dashboard(
                userTask.get(),
                profileTask.get(),
                ordersTask.get()
            );
        }
    }

    static String fetchFromFastest(String id) throws Exception {
        try (var scope = new StructuredTaskScope.ShutdownOnSuccess<String>()) {

            scope.fork(() -> {
                Thread.sleep(Duration.ofMillis(200));
                return "Response from Service A";
            });

            scope.fork(() -> {
                Thread.sleep(Duration.ofMillis(100));
                return "Response from Service B";
            });

            scope.fork(() -> {
                Thread.sleep(Duration.ofMillis(300));
                return "Response from Service C";
            });

            scope.join().throwIfFailed();
            return scope.result();
        }
    }

    static void demonstrateFailure() {
        try (var scope = new StructuredTaskScope.ShutdownOnFailure()) {

            scope.fork(() -> {
                Thread.sleep(Duration.ofMillis(50));
                return "Success";
            });

            scope.fork(() -> {
                Thread.sleep(Duration.ofMillis(100));
                throw new RuntimeException("Task 2 failed!");
            });

            scope.join();
            scope.throwIfFailed();

        } catch (Exception e) {
            System.out.println("Caught: " + e.getMessage());
        }
    }

    public static void main(String[] args) throws Exception {
        Dashboard dashboard = fetchDashboard("user-123");
        System.out.println("Dashboard: " + dashboard);

        String fastest = fetchFromFastest("user-123");
        System.out.println("Fastest: " + fastest);

        demonstrateFailure();
    }
}
```

<!-- why -->
**What this code shows:**

- Defines `StructuredConcurrencyDemo` and `Dashboard` and 3 more type(s) with 4 methods.
- Uses lambda expressions.
- Uses a `record`.
- Uses the `List` collection.

---

## Real-World Scenarios

### Scenario 1: API gateway aggregation

public AggregatedResponse aggregate(String userId) throws Exception {
    try (var scope = new StructuredTaskScope.ShutdownOnFailure()) {

        var userTask = scope.fork(() -> userService.getUser(userId));
        var ordersTask = scope.fork(() -> orderService.getOrders(userId));
        var recommendationsTask = scope.fork(() -> recommendationService.getFor(userId));

        scope.join().throwIfFailed();

        return new AggregatedResponse(
            userTask.get(),
            ordersTask.get(),
            recommendationsTask.get()
        );
    }
}

### Scenario 2: Timeout with structured concurrency

public <T> T withTimeout(Callable<T> task, Duration timeout) throws Exception {
    try (var scope = new StructuredTaskScope.ShutdownOnFailure()) {
        scope.fork(() -> {
            Thread.sleep(timeout);
            throw new TimeoutException("Operation timed out");
        });

        scope.fork(() -> {
            return task.call();
        });

        scope.join().throwIfFailed();
        return scope.fork(() -> task.call()).get();
    }
}

---

## Common Mistakes

| Mistake | Problem | Fix |
|---------|---------|-----|
| Forgetting `scope.join()` | Tasks may not complete | Always call `join()` before accessing results |
| Using raw ExecutorService | Resource leaks | Use structured task scopes |
| Not handling `throwIfFailed()` | Errors silently lost | Always check for failures |
| Long-running tasks in scope | Blocks the scope | Use virtual threads for I/O |
| Nested scopes | Can get confusing | Keep nesting shallow |

## References

- [dev.java — the official OpenJDK site](https://dev.java/)
- [Oracle — official JDK documentation](https://docs.oracle.com/en/java/javase/26/docs/api/)
