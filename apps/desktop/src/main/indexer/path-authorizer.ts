import fs from 'fs';
import path from 'path';

export interface PathAuthorizationResult {
  authorized: boolean;
  reason?: string;
  canonicalPath?: string;
}

/**
 * Validates whether a file is authorized for ingestion into GhostBrain.
 *
 * Enforces:
 * 1. Path traversal rejection (no ".." segments, no null bytes, no Windows alternate data streams).
 * 2. Canonical ancestor validation: resolves fs.realpathSync.native to confirm containment inside authorized root(s).
 * 3. Inspect fs.lstat: reject symbolic links, reparse points, and directory junctions escaping watched roots.
 * 4. Enforce link count (stat.nlink === 1 for regular files): hardlinked outside files cannot bypass denial.
 * 5. Does NOT delete original user files on rejection.
 */
export function authorizeSourcePath(
  targetPath: string,
  rootPath: string,
  allowedRoots: string[] = []
): PathAuthorizationResult {
  if (!targetPath || typeof targetPath !== 'string') {
    return { authorized: false, reason: 'Empty or invalid path' };
  }

  // 1. Path traversal syntax rejection
  const normalized = targetPath.replace(/\\/g, '/');
  if (normalized.split('/').includes('..') || targetPath.includes('..')) {
    return { authorized: false, reason: 'Path traversal ("..") detected' };
  }

  // Reject Windows alternate data streams or unsupported device namespace escapes
  if (process.platform === 'win32' && (targetPath.startsWith('\\\\') || targetPath.slice(2).includes(':'))) {
    return { authorized: false, reason: 'Unsupported Windows namespace or alternate data stream' };
  }

  // 2. Canonical root resolution
  let canonicalRoot: string;
  try {
    canonicalRoot = fs.realpathSync.native(rootPath);
  } catch (err: any) {
    return { authorized: false, reason: `Cannot resolve root directory: ${err.message}` };
  }

  const validRoots = allowedRoots.length > 0 ? allowedRoots : [canonicalRoot];
  const canonicalValidRoots: string[] = [];
  for (const r of validRoots) {
    try {
      canonicalValidRoots.push(fs.realpathSync.native(r));
    } catch {
      // ignore non-existent allowed roots
    }
  }
  if (canonicalValidRoots.length === 0) {
    canonicalValidRoots.push(canonicalRoot);
  }

  // 3. Inspect fs.lstat on targetPath
  let targetLstat: fs.Stats;
  try {
    targetLstat = fs.lstatSync(targetPath);
  } catch (err: any) {
    return { authorized: false, reason: `Target path cannot be stated: ${err.message}` };
  }

  // 4. Resolve canonical realpath of target
  let canonicalTarget: string;
  try {
    canonicalTarget = fs.realpathSync.native(targetPath);
  } catch (err: any) {
    return { authorized: false, reason: `Cannot resolve canonical realpath: ${err.message}` };
  }

  // Check if canonical target is contained within at least one valid canonical root
  const isContained = canonicalValidRoots.some((root) => {
    const rel = path.relative(root, canonicalTarget);
    return rel === '' || (!path.isAbsolute(rel) && rel !== '..' && !rel.startsWith('..' + path.sep));
  });

  if (!isContained) {
    return {
      authorized: false,
      reason: `Canonical target "${canonicalTarget}" escapes authorized roots`
    };
  }

  // Reject symbolic links or reparse points for regular file ingestion
  if (targetLstat.isSymbolicLink()) {
    return { authorized: false, reason: 'Symbolic links and reparse points are not authorized for direct ingestion' };
  }

  // 5. Enforce link count (stat.nlink === 1 for regular files)
  let targetStat: fs.Stats;
  try {
    targetStat = fs.statSync(targetPath);
  } catch (err: any) {
    return { authorized: false, reason: `Target path cannot be stated: ${err.message}` };
  }

  if (targetStat.isFile()) {
    if (targetStat.nlink !== 1) {
      return {
        authorized: false,
        reason: `Hard-linked file rejected: nlink (${targetStat.nlink}) !== 1`
      };
    }
  }

  // 6. Inspect every parent directory component between canonicalRoot and targetPath
  let currentDir = path.dirname(path.resolve(targetPath));
  const resolvedRoot = path.resolve(canonicalRoot);
  while (currentDir && currentDir !== path.dirname(currentDir)) {
    try {
      const dirLstat = fs.lstatSync(currentDir);
      if (dirLstat.isSymbolicLink()) {
        const dirReal = fs.realpathSync.native(currentDir);
        const dirContained = canonicalValidRoots.some((root) => {
          const rel = path.relative(root, dirReal);
          return rel === '' || (!path.isAbsolute(rel) && rel !== '..' && !rel.startsWith('..' + path.sep));
        });
        if (!dirContained) {
          return {
            authorized: false,
            reason: `Intermediate directory "${currentDir}" escapes authorized roots`
          };
        }
      }
    } catch {
      return { authorized: false, reason: `Intermediate directory "${currentDir}" cannot be stated` };
    }
    if (path.resolve(currentDir) === resolvedRoot) break;
    currentDir = path.dirname(currentDir);
  }

  return { authorized: true, canonicalPath: canonicalTarget };
}

/**
 * Validates whether a directory entry is traversable during indexing.
 * Rejects junctions, symbolic links, or reparse points pointing outside authorized roots.
 */
export function isDirectoryTraversable(
  dirPath: string,
  rootPath: string,
  allowedRoots: string[] = []
): boolean {
  try {
    const lstat = fs.lstatSync(dirPath);
    const canonicalRoot = fs.realpathSync.native(rootPath);
    const validRoots = allowedRoots.length > 0 ? allowedRoots : [canonicalRoot];

    if (lstat.isSymbolicLink()) {
      // Junction or symlink directory
      let realTarget: string;
      try {
        realTarget = fs.realpathSync.native(dirPath);
      } catch {
        return false;
      }
      const isInside = validRoots.some((r) => {
        try {
          const cRoot = fs.realpathSync.native(r);
          const rel = path.relative(cRoot, realTarget);
          return rel === '' || (!path.isAbsolute(rel) && rel !== '..' && !rel.startsWith('..' + path.sep));
        } catch {
          return false;
        }
      });
      if (!isInside) return false;
    }

    const realDir = fs.realpathSync.native(dirPath);
    return validRoots.some((r) => {
      try {
        const cRoot = fs.realpathSync.native(r);
        const rel = path.relative(cRoot, realDir);
        return rel === '' || (!path.isAbsolute(rel) && rel !== '..' && !rel.startsWith('..' + path.sep));
      } catch {
        return false;
      }
    });
  } catch {
    return false;
  }
}
