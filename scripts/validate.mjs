import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as yaml from 'js-yaml';
import Ajv2020 from 'ajv/dist/2020.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const dataDir = path.join(rootDir, 'data');
const schemaPath = path.join(rootDir, 'schema', 'resume.schema.json');

async function main() {
  const schemaRaw = await fs.readFile(schemaPath, 'utf8');
  const schema = JSON.parse(schemaRaw);

  const ajv = new Ajv2020({ allErrors: true, strict: true });
  const validate = ajv.compile(schema);

  const entries = await fs.readdir(dataDir);
  const yamlFiles = entries.filter((name) => name.endsWith('.yaml') || name.endsWith('.yml')).sort();

  if (yamlFiles.length === 0) {
    console.error('No YAML files found in data/');
    process.exit(1);
  }

  let hasError = false;

  for (const fileName of yamlFiles) {
    const filePath = path.join(dataDir, fileName);
    let data;

    try {
      const content = await fs.readFile(filePath, 'utf8');
      data = yaml.load(content);
    } catch (err) {
      console.error(`[FAIL] ${fileName}: Failed to parse YAML - ${err.message}`);
      hasError = true;
      continue;
    }

    const valid = validate(data);
    if (!valid) {
      console.error(`[FAIL] ${fileName}: Schema validation errors:`);
      for (const error of validate.errors ?? []) {
        const location = error.instancePath || '/';
        const detail = error.params ? ` (${JSON.stringify(error.params)})` : '';
        console.error(`  - ${location}: ${error.message}${detail}`);
      }
      hasError = true;
    } else {
      console.log(`[OK]   ${fileName}`);
    }
  }

  if (hasError) {
    process.exit(1);
  }

  console.log(`\nValidated ${yamlFiles.length} resume data file(s) successfully.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
