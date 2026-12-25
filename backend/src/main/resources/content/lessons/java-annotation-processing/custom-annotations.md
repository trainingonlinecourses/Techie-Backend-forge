---
title: Custom Annotations — Metadata for Your Code
summary: What annotations are, how to create custom ones, annotation retention, targets, processing with reflection, and how organizations use annotations for frameworks.
order: 3
minutes: 25
topics: [annotations, custom-annotations, retention, target, reflection, annotation-processing]
docs:
  - https://docs.oracle.com/javase/tutorial/java/annotations/
---
# Custom Annotations — Metadata for Your Code


## In plain words

What annotations are, how to create custom ones, annotation retention, targets, processing with reflection, and how organizations use annotations for frameworks.

## The Concept, From Zero

Annotations are metadata you attach to code. They don't do anything by themselves — they need a processor (like Spring, JUnit, or your own reflection code) to act on them:


**What this code does — step by step:**

1. Built-in annotations you already use
2. `@Override` — Compiler check: this method overrides a parent
3. `@FXML` — JavaFX: inject a UI element
4. `@Test` — JUnit: mark a test method
5. Custom annotations YOU can create
6. `@RateLimited(limit = 100, window = 60)` — Custom: rate limit this endpoint
7. `@Cached(ttl = 300)` — Custom: cache this method's result
8. `@Audited` — Custom: log this operation for compliance

The same code, clean:

```java
@Override
@FXML
@Test

@RateLimited(limit = 100, window = 60)
@Cached(ttl = 300)
@Audited
```

---

## Creating Custom Annotations


**What this code does — step by step:**

1. Step 1: Define the annotation
2. `@Retention(RetentionPolicy.RUNTIME)` — Keep at runtime (accessible via reflection)
3. `@Target(ElementType.METHOD)` — Can only be placed on methods
4. `int limit();` — Required parameter
5. `long window() default 60;` — Optional parameter with default
6. `String key() default "";` — Optional parameter
7. Step 2: Use it
8. ...
9. Step 3: Process it (via reflection)
10. `int limit = annotation.limit();` — 100
11. `long window = annotation.window();` — 60

The same code, clean:

```java
import java.lang.annotation.*;

@Retention(RetentionPolicy.RUNTIME)
@Target(ElementType.METHOD)
public @interface RateLimited {
    int limit();
    long window() default 60;
    String key() default "";
}

@RateLimited(limit = 100, window = 60)
public ResponseEntity<?> handleRequest() {
}

Method method = controller.getClass().getMethod("handleRequest");
RateLimited annotation = method.getAnnotation(RateLimited.class);
int limit = annotation.limit();
long window = annotation.window();
```

<!-- why -->
**What this code shows:**

- Defines `RateLimited`.
- Uses an interface.

---

## Retention Policies

@Retention(RetentionPolicy.SOURCE)   // Discarded after compilation (like @Override)
@Retention(RetentionPolicy.CLASS)    // Kept in .class file but not at runtime
@Retention(RetentionPolicy.RUNTIME)  // Kept at runtime (accessible via reflection)

## Targets


**What this code does — step by step:**

1. `@Target(ElementType.TYPE)` — Classes, interfaces, enums
2. `@Target(ElementType.METHOD)` — Methods
3. `@Target(ElementType.FIELD)` — Fields
4. `@Target(ElementType.PARAMETER)` — Method parameters
5. `@Target(ElementType.CONSTRUCTOR)` — Constructors
6. `@Target(ElementType.LOCAL_VARIABLE)` — Local variables
7. `@Target({ElementType.TYPE, ElementType.METHOD})` — Multiple targets

The same code, clean:

```java
@Target(ElementType.TYPE)
@Target(ElementType.METHOD)
@Target(ElementType.FIELD)
@Target(ElementType.PARAMETER)
@Target(ElementType.CONSTRUCTOR)
@Target(ElementType.LOCAL_VARIABLE)
@Target({ElementType.TYPE, ElementType.METHOD})
```

---

## Line-by-Line Walkthrough


**What this code does — step by step:**

1. Line 1: Define a custom annotation for validation
2. Line 2: Define a custom annotation for caching
3. `int ttlSeconds() default 300;` — time to live
4. `String key() default "";` — cache key
5. Line 3: Define a custom annotation for auditing
6. `String action();` — what action is being performed
7. `boolean logParams() default false;` — whether to log parameters
8. Line 4: Use the annotations
9. Line 5: Annotation processor using reflection
10. Check @NotBlank
11. Check @Range
12. Line 6: Cache annotation processor
13. Line 7: Audit annotation processor
14. Line 8: Test validation
15. `System.out.println("Valid user errors: " + validErrors);` — []
16. `System.out.println("Invalid user errors: " + invalidErrors);` — [name: ..., age: ..., email: ...]
17. Line 9: Test cache annotation
18. Line 10: Test audit annotation

The same code, clean:

```java
import java.lang.annotation.*;
import java.lang.reflect.*;
import java.util.*;

public class CustomAnnotationsDemo {
    @Retention(RetentionPolicy.RUNTIME)
    @Target(ElementType.FIELD)
    public @interface NotBlank {
        String message() default "Field cannot be blank";
    }

    @Retention(RetentionPolicy.RUNTIME)
    @Target(ElementType.FIELD)
    public @interface Range {
        int min() default 0;
        int max() default Integer.MAX_VALUE;
        String message() default "Value out of range";
    }

    @Retention(RetentionPolicy.RUNTIME)
    @Target(ElementType.METHOD)
    public @interface Cached {
        int ttlSeconds() default 300;
        String key() default "";
    }

    @Retention(RetentionPolicy.RUNTIME)
    @Target(ElementType.METHOD)
    public @interface Audited {
        String action();
        boolean logParams() default false;
    }

    static class User {
        @NotBlank(message = "Name is required")
        private String name;

        @Range(min = 0, max = 150, message = "Age must be between 0 and 150")
        private int age;

        @NotBlank(message = "Email is required")
        private String email;

        User(String name, int age, String email) {
            this.name = name;
            this.age = age;
            this.email = email;
        }
    }

    static class Validator {
        public static List<String> validate(Object obj) throws IllegalAccessException {
            List<String> errors = new ArrayList<>();
            Class<?> clazz = obj.getClass();

            for (Field field : clazz.getDeclaredFields()) {
                field.setAccessible(true);
                Object value = field.get(obj);

                NotBlank notBlank = field.getAnnotation(NotBlank.class);
                if (notBlank != null) {
                    if (value == null || value.toString().isBlank()) {
                        errors.add(field.getName() + ": " + notBlank.message());
                    }
                }

                Range range = field.getAnnotation(Range.class);
                if (range != null && value instanceof Integer intValue) {
                    if (intValue < range.min() || intValue > range.max()) {
                        errors.add(field.getName() + ": " + range.message());
                    }
                }
            }
            return errors;
        }
    }

    static Map<String, Object> cache = new HashMap<>();

    public static <T> T getCachedResult(String key, int ttl, java.util.function.Supplier<T> supplier) {
        String cacheKey = key;
        if (cache.containsKey(cacheKey)) {
            return (T) cache.get(cacheKey);
        }
        T result = supplier.get();
        cache.put(cacheKey, result);
        return result;
    }

    public static void auditMethod(Object obj, String methodName, Object... args) throws Exception {
        Method method = obj.getClass().getMethod(methodName);
        Audited audited = method.getAnnotation(Audited.class);

        if (audited != null) {
            System.out.println("[AUDIT] Action: " + audited.action());
            if (audited.logParams()) {
                System.out.println("[AUDIT] Parameters: " + Arrays.toString(args));
            }
        }
    }

    public static void main(String[] args) throws Exception {
        User validUser = new User("Alice", 30, "alice@example.com");
        User invalidUser = new User("", 200, "");

        List<String> validErrors = Validator.validate(validUser);
        List<String> invalidErrors = Validator.validate(invalidUser);

        System.out.println("Valid user errors: " + validErrors);
        System.out.println("Invalid user errors: " + invalidErrors);

        System.out.println("@Cached annotation found: " +
            DemoService.class.getMethod("getData").isAnnotationPresent(Cached.class));

        System.out.println("@Audited annotation found: " +
            DemoService.class.getMethod("processOrder").isAnnotationPresent(Audited.class));
    }

    static class DemoService {
        @Cached(ttlSeconds = 600, key = "data")
        public String getData() { return "data"; }

        @Audited(action = "process-order", logParams = true)
        public void processOrder(String orderId) { }
    }
}
```

<!-- why -->
**What this code shows:**

- Defines `CustomAnnotationsDemo` and `NotBlank` and 6 more type(s) with 6 methods.
- Uses an interface.
- Uses the `List` collection.
- Uses the `Map` collection.

---

## Real-World Scenarios

### Scenario 1: Custom validation framework

```java
@Retention(RetentionPolicy.RUNTIME)
@Target(ElementType.FIELD)
public @interface Email {
    String message() default "Invalid email format";
}

// Process with reflection
public static boolean isValidEmail(Object obj) throws IllegalAccessException {
    for (Field field : obj.getClass().getDeclaredFields()) {
        Email email = field.getAnnotation(Email.class);
        if (email != null) {
            String value = (String) field.get(obj);
            if (value == null || !value.matches("^[\\w.-]+@[\\w.-]+\\.\\w{2,}$")) {
                return false;
            }
        }
    }
    return true;
}
```

<!-- why -->
**What this code shows:**

- Defines `Email` with methods `isValidEmail()`.
- Uses an interface.
- Uses regex matching.
- Uses loops.

### Scenario 2: AOP-based audit logging

```java
@Aspect
@Component
public class AuditAspect {
    @Around("@annotation(audited)")
    public Object audit(ProceedingJoinPoint joinPoint, Audited audited) throws Throwable {
        String action = audited.action();
        String user = SecurityContextHolder.getContext().getAuthentication().getName();

        log.info("User {} performing action: {}", user, action);
        Object result = joinPoint.proceed();
        log.info("Action {} completed successfully", action);

        auditLogRepository.save(new AuditLog(user, action, Instant.now()));
        return result;
    }
}
```

<!-- why -->
**What this code shows:**

- Defines `AuditAspect` with methods `audit()`.

---

## Common Mistakes

| Mistake | Problem | Fix |
|---------|---------|-----|
| Using SOURCE retention | Not available at runtime | Use RUNTIME for reflection-based processing |
| Forgetting `@Target` | Annotation can be placed anywhere | Specify valid targets |
| Not handling null values | NullPointerException in processor | Check for null before accessing annotation |
| Over-annotating | Code becomes noisy | Only annotate where it adds value |
| Using annotations for logic | Annotations are metadata, not code | Process annotations in frameworks/tools |

## References

- [GeeksforGeeks — Java](https://www.geeksforgeeks.org/java/java/)
- [Oracle — The Java™ Tutorials](https://docs.oracle.com/javase/tutorial/java/annotations/)
