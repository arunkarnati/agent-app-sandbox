/**
 * Run: `pnpm --dir apps/web check:browser-storage`
 */
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const appRoot = fileURLToPath(new URL("../", import.meta.url));
const sourceRoot = path.join(appRoot, "src");
const registryPath = path.join(sourceRoot, "lib/browser/storage.ts");
const registryRelativePath = path.relative(sourceRoot, registryPath);
const storageApiNames = new Set([
  "createBrowserStorageItem",
  "readBrowserStorageItem",
  "writeBrowserStorageItem",
  "removeBrowserStorageItem",
  "subscribeToBrowserStorageItem",
]);
const sourceExtensions = new Set([".js", ".jsx", ".mjs", ".ts", ".tsx"]);
const namespacedKeyPattern = /^[a-z0-9][a-z0-9._-]*:[a-z0-9][a-z0-9._:-]*$/i;
const errors = [];

async function listSourceFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const nestedFiles = await Promise.all(
    entries.map(async (entry) => {
      const entryPath = path.join(directory, entry.name);
      if (entry.isDirectory()) {
        return listSourceFiles(entryPath);
      }
      if (entry.isFile() && sourceExtensions.has(path.extname(entry.name))) {
        return [entryPath];
      }
      return [];
    }),
  );
  return nestedFiles.flat();
}

function getPropertyName(name) {
  if (ts.isIdentifier(name) || ts.isStringLiteral(name)) {
    return name.text;
  }
  return undefined;
}

function unwrapExpression(expression) {
  let current = expression;
  while (
    ts.isAsExpression(current) ||
    ts.isSatisfiesExpression(current) ||
    ts.isTypeAssertionExpression(current)
  ) {
    current = current.expression;
  }
  return current;
}

function getStorageRegistry(sourceFile) {
  let registry;

  function visit(node) {
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.name.text === "BROWSER_STORAGE_ITEMS" &&
      node.initializer &&
      ts.isObjectLiteralExpression(unwrapExpression(node.initializer))
    ) {
      registry = unwrapExpression(node.initializer);
    }
    ts.forEachChild(node, visit);
  }

  visit(sourceFile);
  if (!registry) {
    errors.push(`${registryRelativePath}: missing BROWSER_STORAGE_ITEMS registry`);
    return new Set();
  }

  const itemIds = new Set();
  const storageKeys = new Set();
  for (const item of registry.properties) {
    if (
      !ts.isPropertyAssignment(item) ||
      !ts.isObjectLiteralExpression(item.initializer)
    ) {
      errors.push(
        `${registryRelativePath}: each storage item must define a key and area`,
      );
      continue;
    }

    const itemId = getPropertyName(item.name);
    let label;
    let key;
    let area;
    let description;
    for (const property of item.initializer.properties) {
      if (!ts.isPropertyAssignment(property)) {
        continue;
      }
      const propertyName = getPropertyName(property.name);
      if (propertyName === "label" && ts.isStringLiteral(property.initializer)) {
        label = property.initializer.text;
      } else if (propertyName === "key" && ts.isStringLiteral(property.initializer)) {
        key = property.initializer.text;
      } else if (propertyName === "area" && ts.isStringLiteral(property.initializer)) {
        area = property.initializer.text;
      } else if (
        propertyName === "description" &&
        ts.isStringLiteral(property.initializer)
      ) {
        description = property.initializer.text;
      }
    }

    if (
      !itemId ||
      !label ||
      !key ||
      !description ||
      (area !== "local" && area !== "session")
    ) {
      errors.push(
        `${registryRelativePath}: storage items need an id, label, key, description, and valid area`,
      );
      continue;
    }
    if (storageKeys.has(key)) {
      errors.push(`${registryRelativePath}: duplicate storage key "${key}"`);
    }
    itemIds.add(itemId);
    storageKeys.add(key);
  }
  return itemIds;
}

function report(node, sourceFile, message) {
  const { line } = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile));
  errors.push(
    `${path.relative(sourceRoot, sourceFile.fileName)}:${line + 1}: ${message}`,
  );
}

function checkSource(sourceFile, registryItemIds) {
  function visit(node) {
    if (
      (ts.isIdentifier(node) &&
        (node.text === "localStorage" || node.text === "sessionStorage")) ||
      (ts.isElementAccessExpression(node) &&
        ts.isStringLiteral(node.argumentExpression) &&
        (node.argumentExpression.text === "localStorage" ||
          node.argumentExpression.text === "sessionStorage"))
    ) {
      report(
        node,
        sourceFile,
        "use the central browser storage service instead of direct storage access",
      );
    }

    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      /key$/i.test(node.name.text) &&
      node.initializer &&
      ts.isStringLiteralLike(node.initializer)
    ) {
      report(node, sourceFile, "declare browser storage keys in BROWSER_STORAGE_ITEMS");
    }

    if (
      ts.isPropertyAssignment(node) &&
      getPropertyName(node.name) === "key" &&
      ts.isStringLiteralLike(node.initializer) &&
      namespacedKeyPattern.test(node.initializer.text)
    ) {
      report(node, sourceFile, "declare browser storage keys in BROWSER_STORAGE_ITEMS");
    }

    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.name.text === "BROWSER_STORAGE_ITEMS"
    ) {
      report(
        node,
        sourceFile,
        "declare BROWSER_STORAGE_ITEMS only in the browser storage service",
      );
    }

    if (
      ts.isCallExpression(node) &&
      ts.isIdentifier(node.expression) &&
      storageApiNames.has(node.expression.text)
    ) {
      const itemId = node.arguments[0];
      if (!itemId || !ts.isStringLiteral(itemId) || !registryItemIds.has(itemId.text)) {
        report(
          node,
          sourceFile,
          "browser storage APIs must use a registered storage item id",
        );
      }
    }

    ts.forEachChild(node, visit);
  }

  visit(sourceFile);
}

const registrySource = await readFile(registryPath, "utf8");
const registryFile = ts.createSourceFile(
  registryPath,
  registrySource,
  ts.ScriptTarget.Latest,
  true,
  ts.ScriptKind.TS,
);
const registryItemIds = getStorageRegistry(registryFile);
const sourceFiles = await listSourceFiles(sourceRoot);

for (const filePath of sourceFiles) {
  if (path.relative(sourceRoot, filePath) === registryRelativePath) {
    continue;
  }

  const source = await readFile(filePath, "utf8");
  const scriptKind = path.extname(filePath) === ".tsx" ? ts.ScriptKind.TSX : undefined;
  const sourceFile = ts.createSourceFile(
    filePath,
    source,
    ts.ScriptTarget.Latest,
    true,
    scriptKind,
  );
  checkSource(sourceFile, registryItemIds);
}

if (errors.length > 0) {
  process.stderr.write(`${errors.map((error) => `- ${error}`).join("\n")}\n`);
  process.exitCode = 1;
} else {
  process.stdout.write(
    `Browser storage check passed: ${sourceFiles.length} source files use registered storage items.\n`,
  );
}
