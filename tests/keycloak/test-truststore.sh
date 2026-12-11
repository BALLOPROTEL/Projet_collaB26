#!/usr/bin/env bash
# Read-only evidence from the running, isolated CI Keycloak container.
set -euo pipefail
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

cat > "$tmp/CollectorTruststoreProbe.java" <<'JAVA'
import java.nio.file.*;
import java.security.KeyStore;
import java.security.cert.Certificate;
import java.util.*;
import java.util.stream.Collectors;
import javax.net.ssl.*;

public class CollectorTruststoreProbe {
    private static Set<String> certificates(KeyStore store) throws Exception {
        Set<String> result = new HashSet<>();
        for (String alias : Collections.list(store.aliases())) {
            if (store.isCertificateEntry(alias)) {
                result.add(Base64.getEncoder().encodeToString(store.getCertificate(alias).getEncoded()));
            }
        }
        return result;
    }

    private static void require(boolean condition, String message) {
        if (!condition) throw new IllegalStateException(message);
    }

    public static void main(String[] args) throws Exception {
        Path dir = Path.of(System.getProperty("java.home"), "lib", "security");
        Path system = Path.of("/etc/pki/java/cacerts");
        Path jre = dir.resolve("cacerts");
        require(!Files.exists(dir.resolve("jssecacerts")), "Alternate jssecacerts requires review");
        require(System.getProperty("javax.net.ssl.trustStore") == null, "Explicit JSSE store requires review");
        require(Files.isSameFile(jre, system), "JRE cacerts is not the RHEL system store");
        Set<String> expected = certificates(KeyStore.getInstance(system.toFile(), (char[]) null));
        require(!expected.isEmpty(), "System store contains no readable trust anchors");
        TrustManagerFactory factory = TrustManagerFactory.getInstance(TrustManagerFactory.getDefaultAlgorithm());
        factory.init((KeyStore) null);
        Set<String> actual = new HashSet<>();
        for (TrustManager manager : factory.getTrustManagers()) {
            if (manager instanceof X509TrustManager) {
                for (Certificate cert : ((X509TrustManager) manager).getAcceptedIssuers()) {
                    actual.add(Base64.getEncoder().encodeToString(cert.getEncoded()));
                }
            }
        }
        require(actual.equals(expected), "Default JSSE trust anchors differ from RHEL store");
        System.out.println("JRE_SYSTEM_STORE: PASS; anchors=" + expected.size());
        try (var files = Files.walk(Path.of("/opt/keycloak/data"), 5)) {
            var generated = files.filter(Files::isRegularFile)
                .filter(p -> p.getFileName().toString().startsWith("keycloak-truststore."))
                .collect(Collectors.toList());
            for (Path path : generated) {
                Set<String> merged = certificates(KeyStore.getInstance(path.toFile(), (char[]) null));
                require(merged.equals(expected), "Generated Keycloak trust anchors differ from system store");
            }
            System.out.println("KEYCLOAK_GENERATED_STORES_CHECKED: " + generated.size());
        }
        System.out.println("DEFAULT_JSSE_TRUSTSTORE: PASS");
    }
}
JAVA
javac --release 11 -d "$tmp" "$tmp/CollectorTruststoreProbe.java"
container=$(docker compose ps -q keycloak)
test -n "$container"

# Check the actual server process, not merely the image's environment.
# Never print process arguments or environment values: they may contain secrets.
docker compose exec -T keycloak bash -s <<'SHELL'
set -euo pipefail
java_count=0
for proc in /proc/[0-9]*; do
  executable=$(readlink "$proc/exe" 2>/dev/null || true)
  [[ "$executable" == */java ]] || continue
  java_count=$((java_count + 1))
  while IFS= read -r -d '' arg; do
    case "$arg" in
      -Djavax.net.ssl.trustStore*|-Djava.security.properties*|--truststore-paths*)
        echo "REVIEW_REQUIRED: runtime truststore override"; exit 1 ;;
    esac
  done < "$proc/cmdline"
  while IFS= read -r -d '' entry; do
    case "$entry" in
      KC_TRUSTSTORE_PATHS=?*|KC_CONFIG_FILE=?*|KC_CONFIG_KEYSTORE=?*)
        echo "REVIEW_REQUIRED: custom Keycloak truststore/configuration"; exit 1 ;;
      JAVA_TOOL_OPTIONS=*|JDK_JAVA_OPTIONS=*|_JAVA_OPTIONS=*)
        case "$entry" in
          *javax.net.ssl.trustStore*|*java.security.properties*)
            echo "REVIEW_REQUIRED: environment truststore override"; exit 1 ;;
        esac ;;
    esac
  done < "$proc/environ"
done
test "$java_count" -gt 0
shopt -s nullglob dotglob
entries=(/opt/keycloak/conf/truststores/*)
test "${#entries[@]}" -eq 0
if [[ -f /opt/keycloak/conf/keycloak.conf ]] &&
   grep -Eq '^[[:space:]]*truststore-paths[[:space:]]*=' /opt/keycloak/conf/keycloak.conf; then
  echo "REVIEW_REQUIRED: configured truststore paths"; exit 1
fi
echo "KEYCLOAK_PROCESS_CONFIGURATION: PASS"
SHELL

docker cp "$tmp/CollectorTruststoreProbe.class" "$container:/tmp/CollectorTruststoreProbe.class"
docker compose exec -T keycloak java -cp /tmp CollectorTruststoreProbe
