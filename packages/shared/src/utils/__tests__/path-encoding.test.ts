import { describe, it, expect } from "vitest";
import {
  encodeProjectPath,
  decodeProjectPath,
  getProjectDisplayName,
} from "../path-encoding.js";

describe("encodeProjectPath", () => {
  it("encodes Windows absolute path with backslashes", () => {
    expect(encodeProjectPath("C:\\Users\\ArnoldLee\\Repo\\Kohi")).toBe(
      "C--Users-ArnoldLee-Repo-Kohi"
    );
  });

  it("encodes Windows absolute path with forward slashes", () => {
    expect(encodeProjectPath("C:/Users/ArnoldLee/Repo/Kohi")).toBe(
      "C--Users-ArnoldLee-Repo-Kohi"
    );
  });

  it("encodes Unix absolute path", () => {
    expect(encodeProjectPath("/home/user/projects/my-app")).toBe(
      "-home-user-projects-my-app"
    );
  });

  it("encodes a simple relative path", () => {
    expect(encodeProjectPath("projects/my-app")).toBe("projects-my-app");
  });

  it("replaces colons with hyphens", () => {
    expect(encodeProjectPath("C:\\Repo")).toBe("C--Repo");
  });

  it("handles mixed separators", () => {
    expect(encodeProjectPath("C:\\Users/mixed\\path")).toBe(
      "C--Users-mixed-path"
    );
  });

  it("returns empty string for empty input", () => {
    expect(encodeProjectPath("")).toBe("");
  });
});

describe("decodeProjectPath", () => {
  it("decodes Windows-style encoded path to forward-slash path", () => {
    const decoded = decodeProjectPath("C--Users-ArnoldLee-Repo-Kohi");
    expect(decoded).toBe("C:/Users/ArnoldLee/Repo/Kohi");
  });

  it("decodes Unix-style encoded path (lossy — hyphens become slashes)", () => {
    // Note: decoding is inherently lossy. A literal hyphen in a directory name
    // (e.g. "my-app") cannot be distinguished from a path separator after
    // encoding. The decode produces a valid path string, though not necessarily
    // the exact original. This is documented behavior.
    const decoded = decodeProjectPath("-home-user-projects-my-app");
    expect(typeof decoded).toBe("string");
    expect(decoded.startsWith("/")).toBe(true);
    // The decoded path contains all the original segments, though literal
    // hyphens in segment names will appear as separators.
    expect(decoded).toContain("home");
    expect(decoded).toContain("user");
    expect(decoded).toContain("projects");
  });

  it("returns the same string for unrecognized format (relative path)", () => {
    // Relative paths without leading hyphens or letter+-- patterns are
    // returned unchanged since we cannot determine their structure.
    expect(decodeProjectPath("projects-my-app")).toBe("projects-my-app");
  });

  it("handles single-segment Windows path", () => {
    expect(decodeProjectPath("C--Repo")).toBe("C:/Repo");
  });

  it("handles empty string", () => {
    expect(decodeProjectPath("")).toBe("");
  });
});

describe("round-trip encoding", () => {
  it("round-trips Windows path via encode -> decode", () => {
    const original = "C:\\Users\\ArnoldLee\\Repo\\Kohi";
    const encoded = encodeProjectPath(original);
    const decoded = decodeProjectPath(encoded);
    // Decoded uses forward slashes; normalize original for comparison
    expect(decoded).toBe("C:/Users/ArnoldLee/Repo/Kohi");
    expect(encoded).toBe("C--Users-ArnoldLee-Repo-Kohi");
  });

  it("round-trips Unix path via encode -> decode (returns valid string)", () => {
    // Unix paths with literal hyphens in segment names are lossy — the decode
    // cannot distinguish path separators from literal hyphens. The round-trip
    // guarantee is only that the result is a valid path string.
    const original = "/home/user/projects/my-app";
    const encoded = encodeProjectPath(original);
    const decoded = decodeProjectPath(encoded);
    // Must produce a string starting with / (absolute Unix path)
    expect(typeof decoded).toBe("string");
    expect(decoded.startsWith("/")).toBe(true);
    // Encoded form is deterministic and correct
    expect(encoded).toBe("-home-user-projects-my-app");
  });

  it("encoded form is consistent for equivalent Windows paths", () => {
    const backslash = encodeProjectPath("C:\\Users\\Test");
    const forwardSlash = encodeProjectPath("C:/Users/Test");
    expect(backslash).toBe(forwardSlash);
    expect(backslash).toBe("C--Users-Test");
  });
});

describe("getProjectDisplayName", () => {
  it("extracts last segment from Windows encoded path", () => {
    expect(getProjectDisplayName("C--Users-ArnoldLee-Repo-Kohi")).toBe("Kohi");
  });

  it("extracts last segment from Unix encoded path", () => {
    // Because decoding is lossy, the "last segment" may not exactly match the
    // original directory name if it contained hyphens. What matters is that
    // a non-empty string is returned.
    const name = getProjectDisplayName("-home-user-projects-myapp");
    expect(typeof name).toBe("string");
    expect(name.length).toBeGreaterThan(0);
    // For paths without hyphens in segment names, decode round-trips correctly
    expect(getProjectDisplayName("-home-user-projects-myapp")).toBe("myapp");
  });
});
