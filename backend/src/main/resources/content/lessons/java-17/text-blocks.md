---
title: "Text Blocks — Multi-Line Strings Without the Escape Hell"
summary: "What text blocks are, how triple-quoted strings work, why they exist, and how organizations use them for SQL, JSON, and HTML generation."
order: 7
minutes: 20
topics: [text-blocks, multi-line-strings, triple-quotes, java-17, formatting, string-literals]
docs:
  - https://openjdk.org/jeps/378
  - https://docs.oracle.com/en/java/javase/17/text-blocks/index.html
---
# Text Blocks — Multi-Line Strings Without the Escape Hell

## Beginner mental model

Think of a text block like writing a letter on proper paper instead of in shorthand. You start on a new line after `"""`, write each line as you see it, and close with `"""`. Java keeps the layout you typed. Use a normal string for one short line, and a text block for three or more lines.

## The Concept, From Zero

Before Java 17, writing a multi-line string was painful. You had to join lines with `+` and put `\n` at the end of each line. Every double quote inside the text needed `\"`.

```java
// OLD WAY — join lines with + and escape every newline
String oldSql = "SELECT u.id, u.name, u.email\n" +
                "FROM users u\n" +
                "WHERE u.active = true\n" +
                "ORDER BY u.name";
```

<!-- why -->



```java
// NEW WAY — a text block keeps the layout you type
String modernSql = """
        SELECT u.id, u.name, u.email
        FROM users u
        WHERE u.active = true
        ORDER BY u.name
        """;
```

<!-- why -->
**What this code shows:**
- Each line is a separate string joined by `+`.
- `\n` adds the line break by hand.
- One missed `\n` or quote breaks the query.
Java 13 introduced text blocks as a preview, and Java 17 finalized them (JEP 378). A text block starts with `"""` followed by a line break, and ends with `"""`. Everything between them is the string, line by line.

<!-- why -->
**What this code shows:**

- `"""` opens the text block. The newline right after it is not part of the string.
- Every line is written as it will appear. No `\n`, no `+`, no `\"`.
- The closing `"""` sets the left margin. Java removes the common indentation from every line.

## The Rules of Text Blocks

### The opening `"""` must be followed by a newline

```java
// CORRECT — newline after the opening """
String good = """
        Hello World
        """;

// WRONG — no newline, so this compiles as an ordinary string with two empty strings
String bad = """Hello World""";
```

<!-- why -->
**What this code shows:**

- The newline after the opening `"""` is required.
- On one line, `"""` is just an empty string, an identifier and another empty string, which does not compile as you expect.

### The closing `"""` sets the indentation

```java
public class TextBlockIndent {
    public static void main(String[] args) {
        String a = """
Hello
  World
""";
        String b = """
                Hello
                  World
                """;
        System.out.println(a.equals(b));
    }
}
```

<!-- why -->
**What this code shows:**

- In `a`, the closing `"""` sits at column 0, so no space is removed and `World` keeps its two leading spaces.
- In `b`, the closing `"""` sits at column 16, so 16 spaces are removed from each line. `World` keeps two extra spaces.
- Both strings contain the same two lines, so the program prints `true`.

### Line endings and the `\` escape

```java
public class TextBlockLines {
    public static void main(String[] args) {
        String withNewline = """
                line1
                line2
                """;
        String joined = """
                line1\
                line2""";
        System.out.println(withNewline.lines().count());
        System.out.println(joined);
    }
}
```

<!-- why -->
**What this code shows:**

- A text block keeps each line break you type, so `withNewline` has two lines.
- A backslash at the end of a line joins the next line with no break. `joined` prints `line1line2`.
- If the closing `"""` is on the same line as the text, no line break is added at the end.

## The Code — One Program With SQL, JSON and HTML

```java
public class TextBlockDemo {
    public static void main(String[] args) {
        String name = "Alice";
        int age = 30;

        String json = """
                {
                  "name": "%s",
                  "age": %d
                }
                """.formatted(name, age);

        String sql = """
                SELECT id, name, email
                FROM users
                WHERE active = true
                ORDER BY name
                LIMIT 10
                """;

        String html = """
                <html>
                  <body>
                    <h1>%s</h1>
                    <p>Age: %d</p>
                  </body>
                </html>
                """.formatted(name, age);

        System.out.println(json);
        System.out.println(sql);
        System.out.println(html);
        System.out.println("JSON length: " + json.length());
    }
}
```

<!-- why -->
**What this code shows:**

- One program shows the three common uses: JSON, SQL and HTML.
- `.formatted(name, age)` works on a text block like `String.format`. `%s` takes a string and `%d` takes an integer.
- The indentation of the closing `"""` is removed, so the output starts at column 0.
- Text blocks are normal `String` objects, so `json.length()` and every string method work on them.

## Text Blocks vs Regular Strings

```java
public class TextBlockCompare {
    public static void main(String[] args) {
        String regular = "<p>\n" +
                         "  Hello\n" +
                         "</p>";
        String block = """
                <p>
                  Hello
                </p>
                """;
        System.out.println(regular.equals(block));
        System.out.println(block);
    }
}
```

<!-- why -->
**What this code shows:**

- Both strings hold the same characters, so `equals` returns `true`.
- The text block is easier to read and edit. A designer or a DBA can check the layout without decoding escapes.
- Trailing spaces at the end of a line are removed by Java, so the block does not keep invisible spaces.

## Common Mistakes

| Mistake | Problem | Fix |
|---|---|---|
| No newline after opening `"""` | Not a text block | Put `"""` on its own line |
| Wrong closing `"""` indentation | Extra or missing spaces in the result | Align the closing `"""` with the desired left margin |
| Typing `\n` inside a text block | Adds a second line break | Use a real line break instead |
| Forgetting `.formatted(...)` | `%s` stays in the text | Call `formatted` or `String.format` |
| Using a text block for a short string | Extra lines for no gain | Use a normal string for one line |
| Expecting trailing spaces to stay | Java strips them | Put needed spacing in the middle of the line |

## Key Takeaways

1. **Text blocks use `"""`.** The opening quotes need a line break after them.
2. **Indentation is removed automatically.** The closing `"""` position sets the margin.
3. **No escapes for quotes or newlines.** You write the text as it looks.
4. **`formatted()` fills in placeholders.** `%s` is for strings and `%d` is for integers.
5. **Use them for SQL, JSON, HTML and XML.** Any multi-line text becomes readable.

## References

- [OpenJDK — JEP 378: Text Blocks](https://openjdk.org/jeps/378)
- [Oracle — Text Blocks guide](https://docs.oracle.com/en/java/javase/17/text-blocks/index.html)
- [Oracle — Java 17 API documentation](https://docs.oracle.com/en/java/javase/17/docs/api/)
- [dev.java — the official OpenJDK site](https://dev.java/)
