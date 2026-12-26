import * as fs from 'node:fs';
import * as path from 'node:path';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../dist/app.module.js';
import { createOpenApiDocument } from '../dist/bootstrap/swagger.js';

const envPath = path.resolve(process.cwd(), '.env');
if (fs.existsSync(envPath)) {
  process.loadEnvFile(envPath);
}

async function generateOpenApi() {
  const app = await NestFactory.create(AppModule, { logger: false });
  try {
    app.setGlobalPrefix('api/v1');
    const document = createOpenApiDocument(app);
    const outputPath = path.resolve(process.cwd(), 'docs/openapi.json');
    fs.writeFileSync(outputPath, `${JSON.stringify(document, null, 2)}\n`, 'utf8');
    const pathsCount = Object.keys(document.paths ?? {}).length;
    const schemasCount = Object.keys(document.components?.schemas ?? {}).length;
    process.stdout.write(
      `Generated ${outputPath} (${pathsCount} paths, ${schemasCount} schemas)\n`,
    );
  } finally {
    await app.close();
  }
}

await generateOpenApi();
