---
title: Lombok & MapStruct — Eliminate Boilerplate Code
summary: What Lombok and MapStruct are, @Data, @Builder, @Value, @Slf4j, MapStruct mappers, and how organizations use them to write clean, maintainable code.
order: 3
minutes: 30
topics: [lombok, mapstruct, @Data, @Builder, @Value, @Slf4j, mappers, boilerplate]
docs:
  - https://projectlombok.org/features/all
  - https://mapstruct.org/documentation/stable/reference/html/
---
# Lombok & MapStruct — Eliminate Boilerplate Code


## In plain words

What Lombok and MapStruct are, @Data, @Builder, @Value, @Slf4j, MapStruct mappers, and how organizations use them to write clean, maintainable code.

## The Concept, From Zero

### What is Lombok?

Lombok is a Java library that **generates boilerplate code at compile time**. Instead of writing getters, setters, constructors, equals/hashCode, toString, and builders by hand, Lombok generates them for you.

```java
// WITHOUT Lombok — you write 100+ lines
public class User {
    private String name;
    private String email;
    private int age;
    
    public User() {}
    public User(String name, String email, int age) {
        this.name = name;
        this.email = email;
        this.age = age;
    }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }
    public int getAge() { return age; }
    public void setAge(int age) { this.age = age; }
    @Override public boolean equals(Object o) { /* ... */ }
    @Override public int hashCode() { /* ... */ }
    @Override public String toString() { /* ... */ }
}

// WITH Lombok — you write 5 lines
@Data
@AllArgsConstructor
@NoArgsConstructor
public class User {
    private String name;
    private String email;
    private int age;
}
```

<!-- why -->
**What this code shows:**

- Defines `User` with 9 methods.

### What is MapStruct?

MapStruct is a code generator that creates **type-safe mapping code** between Java objects. Instead of manually copying fields from one object to another, MapStruct generates the mapping code at compile time.

```java
// WITHOUT MapStruct — manual mapping
public UserDTO toDTO(User user) {
    UserDTO dto = new UserDTO();
    dto.setName(user.getName());
    dto.setEmail(user.getEmail());
    dto.setAge(user.getAge());
    return dto;
}

// WITH MapStruct — one line
@Mapper(componentModel = "spring")
public interface UserMapper {
    UserDTO toDTO(User user);
}
```

<!-- why -->
**What this code shows:**

- Defines `UserMapper` with methods `toDTO()`.
- Uses an interface.

---

## Lombok Annotations Deep Dive

### @Data — The All-in-One


**What this code does — step by step:**

1. `@Data` — Generates: getters, setters, equals, hashCode, toString
2. `@AllArgsConstructor` — Generates: constructor with all fields
3. `@NoArgsConstructor` — Generates: no-arg constructor
4. What Lombok generates (you don't write this): public Long getId() { return id; }. Public void setId(Long id) { this.id = id; }. Public boolean equals(Object o) { /* field comparison */ }. Public int hashCode() { /* based on fields */ }. Public String toString() { /* "Employee(id=1, name=John, ...)" */ }

The same code, clean:

```java
import lombok.Data;
import lombok.AllArgsConstructor;
import lombok.NoArgsConstructor;

@Data
@AllArgsConstructor
@NoArgsConstructor
public class Employee {
    private Long id;
    private String name;
    private String department;
    private double salary;
    private LocalDate hireDate;
}
```

<!-- why -->
**What this code shows:**

- Defines `Employee`.
- Uses the java.time date-time API.

### @Builder — Fluent Object Creation

import lombok.Builder;
import lombok.Data;

@Data
@Builder
public class Order {
    private Long id;
    private String customerName;
    private List<OrderItem> items;
    private String shippingAddress;
    private PaymentMethod paymentMethod;
    private boolean expedited;
}

// Usage — clean, readable object creation
Order order = Order.builder()
    .id(1L)
    .customerName("John Doe")
    .items(List.of(item1, item2))
    .shippingAddress("123 Main St")
    .paymentMethod(PaymentMethod.CREDIT_CARD)
    .expedited(true)
    .build();

// Partial update with builder
```
Order updated = order.toBuilder()
    .shippingAddress("456 Oak Ave")
    .build();
```

### @Value — Immutable Objects

```java
import lombok.Value;

@Value  // Like @Data but immutable (all fields are final, no setters)
public class Money {
    BigDecimal amount;
    Currency currency;
    
    public Money add(Money other) {
        if (!this.currency.equals(other.currency)) {
            throw new CurrencyMismatchException();
        }
        return new Money(this.amount.add(other.amount), this.currency);
    }
}

// Usage
Money price = new Money(new BigDecimal("29.99"), Currency.USD);
// price.setAmount(...) — COMPILE ERROR: no setter!
```

<!-- why -->
**What this code shows:**

- Defines `Money` with methods `add()`.
- Uses `BigDecimal` for exact decimal math.
- Uses conditionals.

### @Slf4j — Automatic Logger

```java
import lombok.extern.slf4j.Slf4j;

@Slf4j  // Generates: private static final Logger log = LoggerFactory.getLogger(UserService.class);
public class UserService {
    
    public User createUser(String name, String email) {
        log.info("Creating user with email: {}", email);
        
        User user = new User(name, email);
        userRepository.save(user);
        
        log.debug("User created with ID: {}", user.getId());
        return user;
    }
    
    public void deleteUser(Long id) {
        log.warn("Deleting user with ID: {}", id);
        userRepository.deleteById(id);
        log.info("User deleted: {}", id);
    }
}
```

<!-- why -->
**What this code shows:**

- Defines `UserService` with methods `createUser()`, `deleteUser()`.

### @ToString — Debug-Friendly Output

```java
import lombok.ToString;

@ToString(exclude = {"password", "creditCard"})  // Exclude sensitive fields
public class Customer {
    private String name;
    private String email;
    private String password;
    private String creditCard;
    
    // toString() outputs: "Customer(name=John, email=john@example.com)"
    // password and creditCard are NOT included
}
```

<!-- why -->
**What this code shows:**

- Defines `Customer`.

### @EqualsAndHashCode — Proper Object Comparison

```java
import lombok.EqualsAndHashCode;

@EqualsAndHashCode(callSuper = true)  // Include parent class fields
public class PremiumCustomer extends Customer {
    private int loyaltyPoints;
    private String membershipTier;
}

// Two PremiumCustomer objects are equal if ALL fields match
// (including inherited fields from Customer)
```

<!-- why -->
**What this code shows:**

- Defines `PremiumCustomer`.
- Uses inheritance.

---

## Line-by-Line Walkthrough


**What this code does — step by step:**

1. Line 1: Complete Lombok-annotated entity
2. `@Data` — getters, setters, equals, hashCode, toString
3. `@Builder` — fluent builder pattern
4. `@AllArgsConstructor` — constructor with all fields
5. `@NoArgsConstructor` — no-arg constructor
6. `@ToString(exclude = {"password"})` — exclude sensitive field from toString
7. `@Slf4j` — automatic logger
8. `@NonNull` — Generates null check in constructor/setter
9. `@Builder.Default` — Default value when using builder
10. `@EqualsAndHashCode.Exclude` — Don't include in equals/hashCode
11. Line 2: Custom method alongside generated code
12. Line 3: Using the builder
13. `.role(UserRole.ADMIN)` — Override default
14. Line 4: Using the all-args constructor
15. Line 5: toString excludes password
16. Output: User(name=Admin User, email=admin@example.com, role=ADMIN, lastLogin=null)
17. Line 6: equals/hashCode work automatically
18. `System.out.println(users.size());` — 2 — different users
19. Line 7: Lombok with inheritance
20. Line 8: Lombok with static factory methods

The same code, clean:

```java
import lombok.*;
import lombok.extern.slf4j.Slf4j;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
@ToString(exclude = {"password"})
@Slf4j
public class User {

    @NonNull
    private String name;

    @NonNull
    private String email;

    private String password;

    @Builder.Default
    private UserRole role = UserRole.USER;

    @EqualsAndHashCode.Exclude
    private LocalDateTime lastLogin;

    public boolean isAdmin() {
        return this.role == UserRole.ADMIN;
    }
}

User admin = User.builder()
    .name("Admin User")
    .email("admin@example.com")
    .password("secret123")
    .role(UserRole.ADMIN)
    .build();

User regular = new User(
    "Regular User",
    "user@example.com",
    "password456",
    UserRole.USER,
    null
);

System.out.println(admin);

Set<User> users = new HashSet<>();
users.add(admin);
users.add(regular);
System.out.println(users.size());

@Data
@EqualsAndHashCode(callSuper = true)
public class PremiumUser extends User {
    private int loyaltyPoints;
    private String membershipTier;
}

@RequiredArgsConstructor(staticName = "of")
public class Pair<A, B> {
    private final A first;
    private final B second;
}

Pair<String, Integer> pair = Pair.of("age", 25);
```

<!-- why -->
**What this code shows:**

- Defines `User` and `PremiumUser` and 1 more type(s) with methods `isAdmin()`.
- Uses inheritance.
- Uses the `Set` collection.
- Uses the java.time date-time API.

---

## MapStruct Deep Dive

### Basic Mapping


**What this code does — step by step:**

1. Line 1: Simple one-to-one mapping
2. `@Mapper(componentModel = "spring")` — Creates Spring bean
3. `UserMapper INSTANCE = Mappers.getMapper(UserMapper.class);` — For non-Spring
4. Line 2: DTO to Entity
5. `@Mapping(target = "id", ignore = true)` — Don't map ID (generated by DB)
6. `@Mapping(target = "createdAt", ignore = true)` — Don't map createdAt
7. Line 3: Entity to DTO
8. Line 4: Custom field mapping
9. Line 5: What MapStruct generates (you don't write this): @Component. Public class UserMapperImpl implements UserMapper {. @Override. Public User toEntity(UserDTO dto) {. User user = new User(); user.setName(dto.getName()); user.setEmail(dto.getEmail()); // id and createdAt are ignored. Return user; }. }

The same code, clean:

```java
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.factory.Mappers;

@Mapper(componentModel = "spring")
public interface UserMapper {

    UserMapper INSTANCE = Mappers.getMapper(UserMapper.class);

    @Mapping(target = "id", ignore = true)
    @Mapping(target = "createdAt", ignore = true)
    User toEntity(UserDTO dto);

    UserDTO toDTO(User entity);

    @Mapping(source = "firstName", target = "name")
    @Mapping(source = "emailAddress", target = "email")
    UserProfileDTO toProfileDTO(User user);
}
```

<!-- why -->
**What this code shows:**

- Defines `UserMapper`.
- Uses an interface.

### Complex Mappings


**What this code does — step by step:**

1. Line 1: Nested object mapping
2. Line 2: List mapping
3. Line 3: Custom mapping method
4. Line 4: Date formatting
5. Line 5: Default values

The same code, clean:

```java
@Mapper(componentModel = "spring")
public interface OrderMapper {

    @Mapping(source = "customer.name", target = "customerName")
    @Mapping(source = "customer.email", target = "customerEmail")
    @Mapping(source = "items", target = "orderItems")
    OrderDTO toDTO(Order order);

    List<OrderDTO> toDTOList(List<Order> orders);

    @Mapping(target = "status", expression = "java(mapStatus(order.getStatus()))")
    OrderSummaryDTO toSummary(Order order);

    default String mapStatus(OrderStatus status) {
        return status.name().toLowerCase();
    }

    @Mapping(source = "createdAt", target = "createdDate", dateFormat = "yyyy-MM-dd")
    OrderDTO toDTOWithDates(Order order);

    @Mapping(target = "discount", defaultValue = "0.0")
    OrderDTO toDTOWithDefaults(Order order);
}
```

<!-- why -->
**What this code shows:**

- Defines `OrderMapper`.
- Uses an interface.
- Uses the `List` collection.
- Uses generics.

### Reverse Mapping

```java
@Mapper(componentModel = "spring", unmappedTargetPolicy = ReportingPolicy.IGNORE)
public interface ProductMapper {
    
    // Line 1: Both directions
    ProductDTO toDTO(Product product);
    
    @InheritInverseConfiguration  // Reuse mappings from toDTO
    Product toEntity(ProductDTO dto);
    
    // Line 2: Custom reverse mapping
    @Mapping(target = "category", expression = "java(dto.getCategoryId() != null ? categoryRepository.findById(dto.getCategoryId()).orElse(null) : null)")
    Product toEntity(ProductDTO dto);
}
```

<!-- why -->
**What this code shows:**

- Defines `ProductMapper`.
- Uses an interface.

---

## Real-World Scenarios

### Scenario 1: Complete REST API with Lombok & MapStruct


**What this code does — step by step:**

1. Entity
2. DTO
3. Mapper
4. Service
5. `@RequiredArgsConstructor` — Lombok: constructor injection
6. Controller

The same code, clean:

```java
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Entity
@Table(name = "users")
public class User {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String name;

    @Column(nullable = false, unique = true)
    private String email;

    @Column(nullable = false)
    private String password;

    @Enumerated(EnumType.STRING)
    private UserRole role;

    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
        updatedAt = LocalDateTime.now();
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = LocalDateTime.now();
    }
}

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UserDTO {
    private Long id;
    private String name;
    private String email;
    private String role;
    private String createdAt;
    private String updatedAt;
}

@Mapper(componentModel = "spring")
public interface UserMapper {

    @Mapping(target = "id", ignore = true)
    @Mapping(target = "createdAt", ignore = true)
    @Mapping(target = "updatedAt", ignore = true)
    User toEntity(CreateUserRequest request);

    UserDTO toDTO(User entity);

    List<UserDTO> toDTOList(List<User> users);

    default String map(LocalDateTime dateTime) {
        return dateTime != null ? dateTime.format(DateTimeFormatter.ISO_LOCAL_DATE_TIME) : null;
    }

    default String mapEnum(UserRole role) {
        return role != null ? role.name() : null;
    }
}

@Service
@RequiredArgsConstructor
@Slf4j
public class UserService {

    private final UserRepository userRepository;
    private final UserMapper userMapper;

    public UserDTO createUser(CreateUserRequest request) {
        log.info("Creating user with email: {}", request.getEmail());

        User user = userMapper.toEntity(request);
        user.setPassword(passwordEncoder.encode(request.getPassword()));

        User saved = userRepository.save(user);
        log.info("User created with ID: {}", saved.getId());

        return userMapper.toDTO(saved);
    }

    public List<UserDTO> getAllUsers() {
        return userMapper.toDTOList(userRepository.findAll());
    }
}

@RestController
@RequestMapping("/api/users")
@RequiredArgsConstructor
public class UserController {

    private final UserService userService;

    @PostMapping
    public ResponseEntity<UserDTO> createUser(@RequestBody @Valid CreateUserRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(userService.createUser(request));
    }

    @GetMapping
    public ResponseEntity<List<UserDTO>> getAllUsers() {
        return ResponseEntity.ok(userService.getAllUsers());
    }
}
```

<!-- why -->
**What this code shows:**

- Defines `User` and `UserDTO` and 3 more type(s) with 4 methods.
- Uses an interface.
- Uses the `List` collection.
- Uses the java.time date-time API.

### Scenario 2: Lombok with Spring Data JPA

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Entity
@Table(name = "products")
@NamedQueries({
    @NamedQuery(name = "Product.findByCategory",
        query = "SELECT p FROM Product p WHERE p.category = :category")
```java
})
public class Product {
    
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    
    @NotBlank(message = "Product name is required")
    private String name;
    
    @Size(max = 1000)
    private String description;
    
    @NotNull
    @DecimalMin(value = "0.0", inclusive = false)
    private BigDecimal price;
    
    @Min(0)
    private Integer stockQuantity;
    
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "category_id")
    private Category category;
    
    @Builder.Default  // Default to empty list
```

<!-- why -->
**What this code shows:**

- Defines `Product`.
- Uses `BigDecimal` for exact decimal math.

    private List<Tag> tags = new ArrayList<>();
    
```java
    public boolean isInStock() {
        return stockQuantity != null && stockQuantity > 0;
    }
    
    public void reduceStock(int quantity) {
        if (stockQuantity < quantity) {
            throw new InsufficientStockException(id, stockQuantity, quantity);
        }
        this.stockQuantity -= quantity;
    }
}

// Repository
@Repository
public interface ProductRepository extends JpaRepository<Product, Long> {
```
    
    List<Product> findByCategoryName(String categoryName);
    
    @Query("SELECT p FROM Product p WHERE p.price BETWEEN :min AND :max")
    List<Product> findByPriceRange(@Param("min") BigDecimal min, @Param("max") BigDecimal max);
    
    @Query("SELECT p FROM Product p WHERE p.stockQuantity > 0 ORDER BY p.name")
    List<Product> findAvailableProducts();
}

// Service using Lombok
@Service
@RequiredArgsConstructor
@Slf4j
@Transactional
public class ProductService {
    
    private final ProductRepository productRepository;
    private final ProductMapper productMapper;
    
    public ProductDTO createProduct(CreateProductRequest request) {
        Product product = Product.builder()
            .name(request.getName())
            .description(request.getDescription())
            .price(request.getPrice())
            .stockQuantity(request.getStockQuantity())
            .build();
        
        Product saved = productRepository.save(product);
        log.info("Product created: {} (ID: {})", saved.getName(), saved.getId());
        
        return productMapper.toDTO(saved);
    }
    
    public List<ProductDTO> getProductsByCategory(String categoryName) {
        return productRepository.findByCategoryName(categoryName).stream()
            .map(productMapper::toDTO)
            .collect(Collectors.toList());
    }
}

---

## Common Mistakes

| Mistake | Problem | Fix |
|---------|---------|-----|
| Using `@Data` on entities | Generates setters for immutable fields | Use `@Getter` only or `@Value` for immutable |
| Forgetting `@Builder.Default` | Default values ignored when using builder | Add `@Builder.Default` annotation |
| MapStruct null pointer | Nested objects not mapped | Use `@Mapping(source = "nested.field", target = "field")` |
| Lombok with JPA | `@ToString` causes lazy loading | Use `@ToString(exclude = {"lazyField"})` |
| MapStruct circular reference | Stack overflow on bidirectional mapping | Use `@Mapping(target = "parent", ignore = true)` |
| Not using `@RequiredArgsConstructor` | Constructor injection verbose | Replace with `@RequiredArgsConstructor` |
| MapStruct `unmappedTargetPolicy` | Compile error for unmapped fields | Set `ReportingPolicy.IGNORE` or map all fields |
| Lombok `@EqualsAndHashCode` with JPA | Natural keys not considered | Override equals/hashCode with business key |

---

## When to Use What


**What this code does — step by step:**

1. Entity: @Data + @Builder + @NoArgsConstructor + @AllArgsConstructor
2. Value Object: @Value (immutable)
3. DTO: @Data + @Builder
4. Service: @RequiredArgsConstructor + @Slf4j
5. Config: @Value (Lombok) or @ConfigurationProperties

The same code, clean:

```java
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Entity
public class Order { ... }

@Value
public class Money {
    BigDecimal amount;
    Currency currency;
}

@Data
@Builder
public class OrderDTO { ... }

@Service
@RequiredArgsConstructor
@Slf4j
public class OrderService { ... }

@Configuration
@RequiredArgsConstructor
public class AppConfig {
    @Value("${app.name}")
    private final String appName;
}
```

<!-- why -->
**What this code shows:**

- Defines `Order` and `Money` and 3 more type(s).
- Uses `BigDecimal` for exact decimal math.

## References

- [Learn Java Online — interactive exercises](https://www.learnjavaonline.org/)
- [projectlombok.org/features/all](https://projectlombok.org/features/all)
