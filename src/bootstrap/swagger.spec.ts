import type { INestApplication } from '@nestjs/common';
import { SwaggerModule } from '@nestjs/swagger';
import { setupSwagger } from './swagger';

describe('setupSwagger', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('[SH-SW-01] should create OpenAPI document with Holeshot title/version and mount on api/docs', () => {
    const fakeDocument = {
      openapi: '3.0.0',
      info: { title: 'Holeshot BMX Racing API', version: '1.0.0' },
      paths: {},
      components: { securitySchemes: { bearer: {}, cookie: {} } },
    };
    const createDocSpy = jest
      .spyOn(SwaggerModule, 'createDocument')
      .mockReturnValue(fakeDocument as never);
    const setupSpy = jest.spyOn(SwaggerModule, 'setup').mockImplementation(() => undefined);

    const fakeApp = {} as unknown as INestApplication;
    setupSwagger(fakeApp);

    expect(createDocSpy).toHaveBeenCalledTimes(1);
    const passedConfig = createDocSpy.mock.calls[0]?.[1];
    expect(passedConfig?.info.title).toBe('Holeshot BMX Racing API');
    expect(passedConfig?.info.version).toBe('1.0.0');
    expect(setupSpy).toHaveBeenCalledWith('api/docs', fakeApp, fakeDocument, expect.any(Object));
  });

  it('[SH-SW-02] should include bearer and refresh_token cookie security schemes in document config', () => {
    const createDocSpy = jest
      .spyOn(SwaggerModule, 'createDocument')
      .mockReturnValue({ openapi: '3.0.0', info: { title: '', version: '' }, paths: {} } as never);
    jest.spyOn(SwaggerModule, 'setup').mockImplementation(() => undefined);

    setupSwagger({} as unknown as INestApplication);

    const passedConfig = createDocSpy.mock.calls[0]?.[1];
    const schemes = passedConfig?.components?.securitySchemes ?? {};
    expect(schemes).toHaveProperty('bearer');
    expect(schemes).toHaveProperty('cookie');
  });
});
