---
title: Post-Quantum TLS and PEM Keys in Java 27
summary: Java 27 makes TLS 1.3 prefer a post-quantum hybrid key exchange (X25519MLKEM768) by default, and previews a PEM encoder and decoder for keys, certificates and CRLs in java.security.
order: 2
minutes: 20
topics: [tls 1.3, post-quantum, ml-kem, pem, sslparameters, jep527, jep538, java27]
docs:
  - https://openjdk.org/jeps/527
  - https://openjdk.org/jeps/538
  - https://docs.oracle.com/en/java/javase/27/docs/api/
---
# Post-Quantum TLS and PEM Keys in Java 27

## Beginner mental model

Think of it like a lock with two keys. A normal lock opens with one key. A hybrid lock in TLS 1.3 needs a classic key **and** a new quantum-resistant key. An attacker must break both to read the traffic. TLS 1.3 in Java 27 now offers that hybrid lock first.

## Why It Matters

An attacker can record encrypted traffic today and decrypt it later, when a quantum computer exists. This is the "harvest now, decrypt later" risk. The IETF wrote hybrid key exchange schemes for TLS 1.3 to defend against it.

Java already had the building blocks: the KEM API (Java 21) and the ML-KEM algorithm (Java 24). Java 27 connects them to TLS, and adds a PEM API to read and write keys.

## The Code — Hybrid TLS Groups

```java
import javax.net.ssl.SSLContext;
import javax.net.ssl.SSLParameters;
import javax.net.ssl.SSLSocket;

public class HybridTlsDemo {
    public static void main(String[] args) throws Exception {
        SSLSocket socket = (SSLSocket) SSLContext.getDefault()
                .getSocketFactory().createSocket();

        SSLParameters params = socket.getSSLParameters();
        params.setNamedGroups(new String[] {
                "X25519MLKEM768", "SecP256r1MLKEM768", "x25519", "secp256r1"
        });
        socket.setSSLParameters(params);

        System.out.println("Named groups requested:");
        for (String group : params.getNamedGroups()) {
            System.out.println("  " + group);
        }
    }
}
```

<!-- why -->
**What this code shows:**

- Gets the default TLS context and creates a socket without connecting it yet.
- Sets the key exchange schemes, called "named groups" in TLS, in preference order.
- `X25519MLKEM768` combines X25519 (classic) with ML-KEM-768 (post-quantum).
- You do not need this code for the default. Java 27 tries `X25519MLKEM768` first on its own.

## The Default Group List

If code does not set named groups, a Java 27 TLS 1.3 client offers `X25519MLKEM768` first. The full default order is:

`X25519MLKEM768`, `x25519`, `secp256r1`, `secp384r1`, `secp521r1`, `x448`, `ffdhe2048`, `ffdhe3072`, `ffdhe4096`.

The other two hybrids, `SecP256r1MLKEM768` and `SecP384r1MLKEM1024`, exist but are not on by default. Change the list with the system property `jdk.tls.namedGroups` or with `SSLParameters.setNamedGroups`.

## The Code — PEM Encode and Decode (Preview)

```java
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.PEMDecoder;
import java.security.PEMEncoder;

public class PemDemo {
    public static void main(String[] args) throws Exception {
        KeyPairGenerator gen = KeyPairGenerator.getInstance("EC");
        KeyPair pair = gen.generateKeyPair();

        String pem = PEMEncoder.of().encodeToString(pair);
        System.out.println(pem.lines().limit(2).toList());

        KeyPair decoded = PEMDecoder.of().decode(pem, KeyPair.class);
        System.out.println("Same key: " + decoded.getPublic().equals(pair.getPublic()));
    }
}
```

<!-- why -->
**What this code shows:**

- `PEMEncoder.of().encodeToString(...)` turns a `KeyPair` into PEM text with a standard header and base64 body.
- `PEMDecoder.of().decode(pem, KeyPair.class)` reads the text back into a typed object, so no cast is needed.
- This is a preview API in Java 27. Compile and run it with `--enable-preview` and `--release 27`.

Run it with:

```bash
javac --release 27 --enable-preview PemDemo.java
java --enable-preview PemDemo
```

<!-- why -->
**What this code shows:**

- Preview APIs need both the compile flag and the run flag.
- In `jshell`, start it with `jshell --enable-preview` instead.

## PEM API Building Blocks

- `java.security.BinaryEncodable` — sealed interface for types that can convert to and from binary form.
- `java.security.PEMEncoder` — immutable encoder; `withEncryption(password)` encrypts private keys.
- `java.security.PEMDecoder` — immutable decoder; `withDecryption(password)` decrypts protected keys.
- `java.security.PEM` — holder for PEM text whose type has no Java class yet, such as a CSR.

## Common Mistakes

| Mistake | Problem | Fix |
|---|---|---|
| Setting named groups to only the hybrid group | Older peers may not support it | Keep one classic group in the list |
| Running PEM code without `--enable-preview` | Compile or run error | Add the flag to both `javac` and `java` |
| Assuming PQ TLS protects stored data | TLS protects data in transit only | Encrypt sensitive data at rest too |

## Key Takeaways

1. **Hybrid TLS is on by default.** Java 27 prefers `X25519MLKEM768` in TLS 1.3 with no code change.
2. **Two extra hybrids exist.** Enable `SecP256r1MLKEM768` or `SecP384r1MLKEM1024` through named groups if you need them.
3. **PEM is now in the JDK.** `PEMEncoder` and `PEMDecoder` replace hand-written base64 wrapping.
4. **PEM is a preview API.** It needs `--enable-preview` in Java 27.
5. **Hybrid beats pure.** Security holds if either the classic or the post-quantum part is unbroken.

## References

- [OpenJDK — JEP 527: Post-Quantum Hybrid Key Exchange for TLS 1.3](https://openjdk.org/jeps/527)
- [OpenJDK — JEP 538: PEM Encodings of Cryptographic Objects (Third Preview)](https://openjdk.org/jeps/538)
- [Oracle — Java 27 API documentation](https://docs.oracle.com/en/java/javase/27/docs/api/)
