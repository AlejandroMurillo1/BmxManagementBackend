export function expectStatusAndCorrelation(expectedStatus) {
  return [
    `pm.test('HTTP status is ${expectedStatus}', function () {`,
    `  pm.response.to.have.status(${expectedStatus});`,
    '});',
    "pm.test('Response includes x-correlation-id traceability header', function () {",
    "  pm.expect(pm.response.headers.get('x-correlation-id')).to.be.a('string').and.not.be.empty;",
    '});',
  ];
}

export function expectErrorEnvelope(expectedStatus, expectedCode) {
  return [
    ...expectStatusAndCorrelation(expectedStatus),
    `pm.test('ErrorResponseBody matches ${expectedCode} (${expectedStatus})', function () {`,
    '  const body = pm.response.json();',
    `  pm.expect(body.statusCode).to.eql(${expectedStatus});`,
    `  pm.expect(body.code).to.eql('${expectedCode}');`,
    "  pm.expect(body.message).to.be.a('string').and.not.be.empty;",
    "  pm.expect(body.correlationId).to.be.a('string').and.not.be.empty;",
    "  pm.expect(body.timestamp).to.be.a('string').and.not.be.empty;",
    "  pm.expect(body.path).to.be.a('string').and.include('/api/v1/');",
    '});',
  ];
}

function buildPostmanUrl(rawPath) {
  const [pathnamePart, queryPart] = rawPath.split('?');
  const raw = `{{baseUrl}}${rawPath}`;
  const cleanSegments = pathnamePart
    .replace(/^\/+/, '')
    .split('/')
    .filter((seg) => seg.length > 0);

  const query = queryPart
    ? queryPart.split('&').map((pair) => {
        const eqIdx = pair.indexOf('=');
        if (eqIdx === -1) {
          return { key: pair, value: '' };
        }
        return {
          key: decodeURIComponent(pair.slice(0, eqIdx)),
          value: decodeURIComponent(pair.slice(eqIdx + 1)),
        };
      })
    : undefined;

  return {
    raw,
    host: ['{{baseUrl}}'],
    path: cleanSegments,
    ...(query ? { query } : {}),
  };
}

export function createRequest({
  name,
  method,
  path,
  description,
  tokenVar = null,
  noAuth = false,
  headers = [],
  body = undefined,
  prerequest = [],
  tests = [],
}) {
  const requestHeaders = [...headers];
  if (body !== undefined) {
    requestHeaders.unshift({
      key: 'Content-Type',
      value: 'application/json',
      type: 'text',
    });
  }

  let auth;
  if (noAuth) {
    auth = { type: 'noauth' };
  } else if (tokenVar) {
    auth = {
      type: 'bearer',
      bearer: [{ key: 'token', value: `{{${tokenVar}}}`, type: 'string' }],
    };
  }

  const events = [];
  if (prerequest.length > 0) {
    events.push({
      listen: 'prerequest',
      script: { type: 'text/javascript', exec: prerequest },
    });
  }
  if (tests.length > 0) {
    events.push({
      listen: 'test',
      script: { type: 'text/javascript', exec: tests },
    });
  }

  return {
    name,
    ...(events.length > 0 ? { event: events } : {}),
    request: {
      ...(auth ? { auth } : {}),
      method,
      header: requestHeaders,
      ...(body !== undefined
        ? {
            body: {
              mode: 'raw',
              raw: JSON.stringify(body, null, 2),
              options: { raw: { language: 'json' } },
            },
          }
        : {}),
      url: buildPostmanUrl(path),
      ...(description ? { description } : {}),
    },
    response: [],
  };
}

export function createFolder({ name, description, items, prerequest = [], tests = [] }) {
  const events = [];
  if (prerequest.length > 0) {
    events.push({
      listen: 'prerequest',
      script: { type: 'text/javascript', exec: prerequest },
    });
  }
  if (tests.length > 0) {
    events.push({
      listen: 'test',
      script: { type: 'text/javascript', exec: tests },
    });
  }

  return {
    name,
    ...(description ? { description } : {}),
    ...(events.length > 0 ? { event: events } : {}),
    item: items,
  };
}
