// Small dependency-free packer for this game's named, acyclic ES modules.
// Each module keeps its own scope. Unsupported module syntax fails the build.
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));

export async function buildStandalone() {
  const modules = new Map();
  const visiting = new Set();
  const chunks = [];

  async function pack(filename) {
    if (visiting.has(filename)) throw new Error(`Circular import: ${filename}`);
    if (modules.has(filename)) return modules.get(filename);
    visiting.add(filename);
    let source = await readFile(filename, 'utf8');
    const imports = /^import\s*\{([^}]+)\}\s*from\s*['"]([^'"]+)['"];\s*$/gm;
    const bindings = [];
    for (const match of source.matchAll(imports)) {
      const [, names, specifier] = match;
      if (!specifier.startsWith('.')) throw new Error(`Non-local import: ${specifier}`);
      if (!/^\s*\w+(?:\s*,\s*\w+)*\s*,?\s*$/.test(names)) {
        throw new Error(`Unsupported import binding: ${names}`);
      }
      const dependency = await pack(path.resolve(path.dirname(filename), specifier));
      bindings.push(`const {${names}} = ${dependency};`);
    }
    source = source.replace(imports, '');
    const exports = [];
    source = source.replace(/^export (const|let|function|class) (\w+)/gm, (_, kind, name) => {
      exports.push(name);
      return `${kind} ${name}`;
    });
    if (/^\s*(?:import|export)\b/m.test(source) || /\bimport\s*[.(]/.test(source)) {
      throw new Error(`Unsupported module syntax in ${filename}`);
    }
    const id = `module${modules.size}`;
    modules.set(filename, id);
    visiting.delete(filename);
    chunks.push(`// ${path.relative(root, filename).split(path.sep).join('/')}\nconst ${id} = (() => {\n${bindings.join('\n')}\n${source}\nreturn {${exports.join(', ')}};\n})();`);
    return id;
  }

  await pack(path.join(root, 'js/main.js'));
  const script = `(() => {\n'use strict';\n${chunks.join('\n\n')}\n})();`;
  const css = await readFile(path.join(root, 'css/styles.css'), 'utf8');
  const icon = await readFile(path.join(root, 'icons/icon.svg'), 'utf8');
  let html = await readFile(path.join(root, 'index.html'), 'utf8');
  function replaceOnce(from, to) {
    if (html.split(from).length !== 2) throw new Error(`Template changed: ${from}`);
    html = html.replace(from, () => to);
  }
  replaceOnce('<html lang="ru">', '<html lang="ru" data-standalone>');
  replaceOnce('  <link rel="manifest" href="./manifest.webmanifest">\n', '');
  replaceOnce('href="./icons/icon.svg"', `href="data:image/svg+xml;base64,${Buffer.from(icon).toString('base64')}"`);
  replaceOnce('<link rel="stylesheet" href="./css/styles.css">', `<style>\n${css.replace(/<\/style/gi, '<\\/style')}\n</style>`);
  replaceOnce('<script type="module" src="./js/main.js"></script>', `<script>\n${script.replace(/<\/script/gi, '<\\/script')}\n</script>`);
  return html;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const html = await buildStandalone();
  await writeFile(path.join(root, 'standoff3d.html'), html);
  console.log(`standoff3d.html: ${Buffer.byteLength(html)} bytes (no external assets)`);
}
