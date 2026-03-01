/**
 * Utilities for encoding and decoding project paths to/from
 * Claude's directory-safe encoding scheme.
 *
 * Claude encodes paths by replacing:
 *   - Path separators (both \ and /) with -
 *   - Colons (:) with -
 *
 * Example:
 *   C:\Users\ArnoldLee\Repo\Kohi  =>  C--Users-ArnoldLee-Repo-Kohi
 *   /home/user/projects/my-app    =>  -home-user-projects-my-app
 */

/**
 * Encodes a filesystem path into Claude's project directory encoding.
 * Replaces all path separators (/ and \) and colons (:) with hyphens (-).
 */
export function encodeProjectPath(originalPath: string): string {
  return originalPath
    .replace(/[/\\:]/g, "-");
}

/**
 * Decodes a Claude-encoded project path back to a filesystem path.
 *
 * This is inherently lossy because the encoding is not fully reversible —
 * we cannot distinguish between a hyphen that was originally a path separator
 * vs. a literal hyphen in the path. This function reconstructs a best-effort
 * path using the platform's separator convention.
 *
 * Strategy:
 *   - If the encoded path starts with a letter followed by two hyphens
 *     (e.g. "C--Users-..."), treat as Windows absolute path:
 *     restore first segment as "C:", remainder as backslash-joined segments.
 *   - If the encoded path starts with a single hyphen, treat as Unix absolute
 *     path (the leading "/" became "-").
 *   - Otherwise treat as relative path, return hyphen-separated as-is.
 *
 * For the primary use-case of matching against known paths in sessions-index.json
 * the decoded form is used for display only; the encoded_path is the stable key.
 */
export function decodeProjectPath(encodedPath: string): string {
  // Windows absolute path: starts with single letter followed by "--"
  // e.g. "C--Users-ArnoldLee-Repo-Kohi" -> "C:/Users/ArnoldLee/Repo/Kohi"
  const windowsPattern = /^([A-Za-z])--(.+)$/;
  const windowsMatch = windowsPattern.exec(encodedPath);
  if (windowsMatch !== null) {
    const driveLetter = windowsMatch[1];
    const rest = windowsMatch[2].replace(/-/g, "/");
    return `${driveLetter}:/${rest}`;
  }

  // Unix absolute path: starts with a single hyphen
  // e.g. "-home-user-projects-my-app" -> "/home/user/projects/my-app"
  if (encodedPath.startsWith("-")) {
    return "/" + encodedPath.slice(1).replace(/-/g, "/");
  }

  // Relative path or already clean: return as-is with hyphens
  // Cannot reliably distinguish segment separators from literal hyphens
  return encodedPath;
}

/**
 * Extracts the display name from an encoded project path.
 * Returns the last path segment (after the last separator).
 */
export function getProjectDisplayName(encodedPath: string): string {
  const decoded = decodeProjectPath(encodedPath);
  // Handle both slash types
  const parts = decoded.split(/[/\\]/).filter((p) => p.length > 0);
  return parts[parts.length - 1] ?? encodedPath;
}
