# Changelog

## 1.0.4 — 2026-12-18

- Development and build dependencies moved to fixed releases: `cross-spawn` 7.1.2 (CVE-2026-137197, CVE-2026-137198), `glob` 14.0.9 (CVE-2026-137196), `minimatch` 11.0.18 (CVE-2026-140006, CVE-2026-140008), `tar` 8.1.9 (CVE-2026-140118, CVE-2026-140119, CVE-2026-140234, CVE-2026-140235, CVE-2026-140236, CVE-2026-140237, CVE-2026-140238, CVE-2026-140239, CVE-2026-140240, CVE-2026-140242, CVE-2026-140244, CVE-2026-140245, CVE-2026-140246, CVE-2026-140247, CVE-2026-140248, CVE-2026-140249, CVE-2026-140250, CVE-2026-140251, CVE-2026-140252).
- CI and release builds run on the Node.js 24.24.0 security release (Node.js 22 and 26 lanes moved to 22.24.0 and 26.15.1 where tested).
- `npm audit` of the development install reports 0 vulnerabilities (previously 9).

## 1.0.3 — 2026-11-04

- Publish updated development dependencies with security fixes.
- Validate and publish using patched supported Node.js releases.
- Use ephemeral loopback ports in HTTP integration tests.

## 1.0.0

- Start Stackline maintenance of the documented upstream API.
- Preserve and verify published runtime files and TypeScript declarations.
- Run upstream functional suites against both source and the final package.
- Publish the reviewed CI artifact through GitHub Actions with provenance and immutable release evidence.
- Fix issue 825: recognize the string true produced by the CLI robots flag.
- Fix issues 636/757: reject cyclic proxy forwarding with HTTP 508 before requests grow without bound. Existing proxy headers are preserved.
- Modernize the upstream test harness and HTTP client; preserve all upstream functional cases.

- Keep directory redirects on the same origin, enforce directory listing containment with a path separator boundary, reject malformed path escapes, and parse CORS header lists in linear time.

- Record the inherited whatwg-encoding2 deprecation in release evidence while retaining the compatible encoding sniffer and Node12 contract.
