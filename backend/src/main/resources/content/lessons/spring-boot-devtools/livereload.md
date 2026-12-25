---
title: LiveReload — Instant Browser Refresh
summary: How Spring Boot DevTools LiveReload works, configuring the LiveReload server, browser extensions, and combining with hot restart for rapid development.
order: 3
minutes: 10
topics: [livereload, browser-extension, auto-refresh, devtools, hot-reload]
docs:
  - https://docs.spring.io/spring-boot/reference/using/devtools.html
---
# LiveReload — Instant Browser Refresh


## In plain words

How Spring Boot DevTools LiveReload works, configuring the LiveReload server, browser extensions, and combining with hot restart for rapid development.

## The Concept, From Zero

LiveReload automatically refreshes your browser when classpath resources change. DevTools runs a LiveReload server on port 35729 that notifies the browser to refresh.

```
1. You change a file
2. DevTools detects the change
3. LiveReload server sends a signal to the browser
4. Browser refreshes automatically
```

---

## Setup

```yaml
# application.yml (optional customization)
spring:
  devtools:
    livereload:
      enabled: true  # default: true
      port: 35729    # default: 35729
```

### Browser Extension

Install the LiveReload extension:
- Chrome: "LiveReload" extension
- Firefox: "LiveReload" extension
- Edge: "LiveReload" extension

Click the extension icon → it connects to `localhost:35729` → green indicator = connected.

---

## How It Works




---

## Real-World Scenarios

### Scenario 1: Frontend development

```
// Edit src/main/resources/static/index.html
// Browser refreshes automatically (no manual F5)
```

### Scenario 2: Template changes

```
// Edit src/main/resources/templates/home.html (Thymeleaf)
// Browser refreshes automatically
```

---

## Common Mistakes

| Mistake | Problem | Fix |
|---------|---------|-----|
| LiveReload port blocked | Extension can't connect | Check firewall/antivirus |
| Not installing browser extension | No auto-refresh | Install LiveReload extension |
| Using in production | Security risk + performance | DevTools only activates in dev |
| Conflicting with other tools | Port 35729 occupied | Change port in config |

## Key Takeaways

- Understand and apply **livereload** in real code.
- Understand and apply **browser-extension** in real code.
- Understand and apply **auto-refresh** in real code.
- Understand and apply **devtools** in real code.
- Understand and apply **hot-reload** in real code.

## Key Takeaways

- Understand and apply **livereload** in real code.
- Understand and apply **browser-extension** in real code.
- Understand and apply **auto-refresh** in real code.
- Understand and apply **devtools** in real code.
- Understand and apply **hot-reload** in real code.

## Runnable Example

```java
public class Example {
    public static void main(String[] args) {
        System.out.println("LiveReload — Instant Browser Refresh");
    }
}
```

## References

- [dev.java — the official OpenJDK site](https://dev.java/)
- [docs.spring.io/spring-boot/reference/using/devtools.html](https://docs.spring.io/spring-boot/reference/using/devtools.html)
