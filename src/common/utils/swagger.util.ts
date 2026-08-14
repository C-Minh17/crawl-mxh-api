import { INestApplication } from '@nestjs/common';
import { SwaggerModule } from '@nestjs/swagger';
import * as fs from 'fs';
import * as path from 'path';

export function setupSwagger(app: INestApplication): void {
  const possibleJsonPaths = [
    path.resolve(__dirname, 'swagger.json'),
    path.resolve(process.cwd(), 'src/common/utils/swagger.json'),
    path.resolve(process.cwd(), 'dist/common/utils/swagger.json'),
  ];

  const possibleYamlPaths = [
    path.resolve(__dirname, 'swagger.yaml'),
    path.resolve(process.cwd(), 'src/common/utils/swagger.yaml'),
    path.resolve(process.cwd(), 'dist/common/utils/swagger.yaml'),
  ];

  let swaggerDocument: any = null;

  for (const p of possibleJsonPaths) {
    if (fs.existsSync(p)) {
      try {
        swaggerDocument = JSON.parse(fs.readFileSync(p, 'utf8'));
        break;
      } catch {
        // continue
      }
    }
  }

  if (!swaggerDocument) {
    return;
  }

  const httpAdapter = app.getHttpAdapter();

  // Expose JSON endpoint
  httpAdapter.get('/api/docs-json', (req: any, res: any) => {
    res.json(swaggerDocument);
  });

  // Expose YAML endpoint
  httpAdapter.get('/api/docs-yaml', (req: any, res: any) => {
    for (const yamlPath of possibleYamlPaths) {
      if (fs.existsSync(yamlPath)) {
        res.setHeader('Content-Type', 'text/yaml');
        return res.send(fs.readFileSync(yamlPath, 'utf8'));
      }
    }
    res.status(404).send('YAML file not found');
  });

  // Mount Swagger UI using SwaggerModule.setup for seamless NestJS integration
  SwaggerModule.setup('api/docs', app, swaggerDocument, {
    customSiteTitle: 'Affiliate Trend Analytics API Docs',
    swaggerOptions: {
      persistAuthorization: true,
      displayRequestDuration: true,
    },
  });
}
