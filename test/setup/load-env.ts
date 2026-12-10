import * as fs from 'node:fs';
import * as path from 'node:path';

process.env.NODE_ENV = process.env.NODE_ENV ?? 'test';

const envTestPath = path.resolve(__dirname, '../../.env.test');
if (fs.existsSync(envTestPath)) {
  process.loadEnvFile(envTestPath);
}
