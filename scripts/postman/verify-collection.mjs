import * as assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as net from 'node:net';
import * as path from 'node:path';
import { NestFactory } from '@nestjs/core';

// Load .env.test (isolated test DB) and raise AUTH_THROTTLE_LIMIT for automated runner execution
const envTestPath = path.resolve(process.cwd(), '.env.test');
if (fs.existsSync(envTestPath)) {
  process.loadEnvFile(envTestPath);
}
process.env.NODE_ENV = 'test';
process.env.AUTH_THROTTLE_LIMIT = '200';
process.env.THROTTLE_LIMIT = '1000';

// Fail fast if PostgreSQL TCP socket is unreachable (avoids 30s TypeORM retry loop)
await new Promise((resolve, reject) => {
  const host = process.env.DATABASE_HOST ?? '127.0.0.1';
  const port = Number(process.env.DATABASE_PORT ?? 5434);
  const socket = net.createConnection({ host, port });
  socket.setTimeout(1000);
  socket.once('connect', () => {
    socket.destroy();
    resolve();
  });
  socket.once('timeout', () => {
    socket.destroy();
    reject(new Error(`PostgreSQL connection timeout (${host}:${port})`));
  });
  socket.once('error', (err) => {
    socket.destroy();
    reject(err);
  });
});

const { AppModule } = await import('../../dist/app.module.js');
const { configureApp } = await import('../../dist/bootstrap/configure-app.js');

function createAssertionChain(actual, negated = false) {
  const check = (cond, msg) => {
    const ok = negated ? !cond : cond;
    if (!ok) {
      throw new assert.AssertionError({ message: msg, actual });
    }
  };

  const chain = {
    get to() {
      return chain;
    },
    get be() {
      return chain;
    },
    get and() {
      return chain;
    },
    get have() {
      return chain;
    },
    get with() {
      return chain;
    },
    get at() {
      return chain;
    },
    get not() {
      return createAssertionChain(actual, !negated);
    },
    get empty() {
      const len =
        typeof actual === 'string' || Array.isArray(actual)
          ? actual.length
          : Object.keys(actual ?? {}).length;
      check(len === 0, `Expected ${JSON.stringify(actual)} emptiness check to pass`);
      return chain;
    },
    get null() {
      check(actual === null, `Expected ${JSON.stringify(actual)} null check to pass`);
      return chain;
    },
    get undefined() {
      check(
        actual === undefined,
        `Expected ${JSON.stringify(actual)} undefined check to pass`,
      );
      return chain;
    },
    get exist() {
      check(
        actual !== null && actual !== undefined,
        `Expected ${JSON.stringify(actual)} existence check to pass`,
      );
      return chain;
    },
    get true() {
      check(actual === true, `Expected ${JSON.stringify(actual)} true check to pass`);
      return chain;
    },
    get false() {
      check(actual === false, `Expected ${JSON.stringify(actual)} false check to pass`);
      return chain;
    },
    a(expectedType) {
      const actualType = Array.isArray(actual) ? 'array' : typeof actual;
      check(
        actualType === expectedType,
        `Expected ${JSON.stringify(actual)} to be type ${expectedType}, got ${actualType}`,
      );
      return chain;
    },
    an(expectedType) {
      return chain.a(expectedType);
    },
    eql(expected) {
      let equal = false;
      try {
        assert.deepStrictEqual(actual, expected);
        equal = true;
      } catch {
        equal = false;
      }
      check(
        equal,
        `Expected ${JSON.stringify(actual)} to deeply equal ${JSON.stringify(expected)}`,
      );
      return chain;
    },
    above(n) {
      check(typeof actual === 'number' && actual > n, `Expected ${actual} > ${n}`);
      return chain;
    },
    below(n) {
      check(typeof actual === 'number' && actual < n, `Expected ${actual} < ${n}`);
      return chain;
    },
    least(n) {
      check(typeof actual === 'number' && actual >= n, `Expected ${actual} >= ${n}`);
      return chain;
    },
    most(n) {
      check(typeof actual === 'number' && actual <= n, `Expected ${actual} <= ${n}`);
      return chain;
    },
    oneOf(values) {
      check(
        Array.isArray(values) && values.includes(actual),
        `Expected ${JSON.stringify(actual)} to be one of ${JSON.stringify(values)}`,
      );
      return chain;
    },
    include(substr) {
      const ok =
        (typeof actual === 'string' && actual.includes(substr)) ||
        (Array.isArray(actual) && actual.includes(substr));
      check(ok, `Expected ${JSON.stringify(actual)} to include ${JSON.stringify(substr)}`);
      return chain;
    },
    lengthOf(expectedLen) {
      check(
        (typeof actual === 'string' || Array.isArray(actual)) &&
          actual.length === expectedLen,
        `Expected length ${expectedLen}, got ${actual?.length}`,
      );
      return chain;
    },
  };
  return chain;
}

function interpolate(str, envMap, colMap) {
  return str.replace(/\{\{([^}]+)\}\}/g, (_m, rawKey) => {
    const key = rawKey.trim();
    if (colMap.has(key) && colMap.get(key) !== '') {
      return String(colMap.get(key));
    }
    if (envMap.has(key)) {
      return String(envMap.get(key));
    }
    if (colMap.has(key)) {
      return String(colMap.get(key));
    }
    throw new Error(`Unresolved Postman variable {{${key}}} in "${str}"`);
  });
}

function collectExecutableItems(items, inheritedEvents = [], trail = []) {
  const list = [];
  for (const item of items) {
    const combinedEvents = [...inheritedEvents, ...(item.event ?? [])];
    if (Array.isArray(item.item)) {
      list.push(
        ...collectExecutableItems(item.item, combinedEvents, [...trail, item.name]),
      );
    } else if (item.request) {
      list.push({
        breadcrumbs: [...trail, item.name].join(' > '),
        item,
        events: combinedEvents,
      });
    }
  }
  return list;
}

async function verifyCollection() {
  const collection = JSON.parse(
    fs.readFileSync(
      path.resolve(process.cwd(), 'postman/holeshot-bmx-api.postman_collection.json'),
      'utf8',
    ),
  );
  const environment = JSON.parse(
    fs.readFileSync(
      path.resolve(
        process.cwd(),
        'postman/environments/holeshot-local.postman_environment.json',
      ),
      'utf8',
    ),
  );

  const app = await NestFactory.create(AppModule, { logger: false });
  await configureApp(app);
  await app.listen(0, '127.0.0.1');

  try {
    const address = app.getHttpServer().address();
    const baseUrl = `http://127.0.0.1:${address.port}`;

    const envMap = new Map(
      environment.values.filter((v) => v.enabled).map((v) => [v.key, v.value]),
    );
    envMap.set('baseUrl', baseUrl);

    const colMap = new Map((collection.variable ?? []).map((v) => [v.key, v.value]));
    const cookieJar = new Map();

    const executable = collectExecutableItems(
      collection.item,
      collection.event ?? [],
    );

    let totalRequests = 0;
    let totalAssertions = 0;

    for (const entry of executable) {
      totalRequests++;
      const prereqScripts = entry.events
        .filter((e) => e.listen === 'prerequest')
        .map((e) => (e.script?.exec ?? []).join('\n'));
      const uniqueTestScripts = Array.from(
        new Set(
          entry.events
            .filter((e) => e.listen === 'test')
            .map((e) => (e.script?.exec ?? []).join('\n')),
        ),
      );

      const basePm = {
        environment: {
          get: (k) => envMap.get(k),
          set: (k, v) => envMap.set(k, v),
        },
        collectionVariables: {
          get: (k) => colMap.get(k),
          set: (k, v) => colMap.set(k, v),
        },
        expect: (val) => createAssertionChain(val),
      };

      for (const code of prereqScripts) {
        if (code.trim().length > 0) {
          new Function('pm', code)(basePm);
        }
      }

      const req = entry.item.request;
      const resolvedUrl = interpolate(req.url.raw, envMap, colMap);
      const headers = {};
      for (const h of req.header ?? []) {
        headers[h.key] = interpolate(h.value, envMap, colMap);
      }

      if (req.auth?.type === 'bearer') {
        const tokenEntry = req.auth.bearer?.find((b) => b.key === 'token');
        if (tokenEntry) {
          headers.Authorization = `Bearer ${interpolate(tokenEntry.value, envMap, colMap)}`;
        }
      }

      if (cookieJar.size > 0) {
        headers.Cookie = Array.from(cookieJar.entries())
          .map(([k, v]) => `${k}=${v}`)
          .join('; ');
      }

      const rawBody =
        req.body?.mode === 'raw' && req.body.raw
          ? interpolate(req.body.raw, envMap, colMap)
          : undefined;

      const response = await fetch(resolvedUrl, {
        method: req.method,
        headers,
        body: rawBody,
      });

      const setCookies =
        typeof response.headers.getSetCookie === 'function'
          ? response.headers.getSetCookie()
          : response.headers.get('set-cookie')
            ? [response.headers.get('set-cookie')]
            : [];

      for (const sc of setCookies) {
        const firstPair = sc.split(';')[0] ?? '';
        const eqIdx = firstPair.indexOf('=');
        if (eqIdx > 0) {
          const name = firstPair.slice(0, eqIdx).trim();
          const val = firstPair.slice(eqIdx + 1).trim();
          if (val === '' || /Max-Age=0/i.test(sc) || /Expires=Thu, 01 Jan 1970/i.test(sc)) {
            cookieJar.delete(name);
          } else {
            cookieJar.set(name, val);
          }
        }
      }

      const responseText = await response.text();
      const headerLookup = (name) => {
        const lower = name.toLowerCase();
        if (lower === 'set-cookie') {
          return setCookies.join('; ');
        }
        return response.headers.get(name);
      };

      const testResults = [];
      const pm = {
        ...basePm,
        test(title, fn) {
          totalAssertions++;
          try {
            fn();
            testResults.push({ title, passed: true });
          } catch (err) {
            testResults.push({ title, passed: false, error: err });
            throw new Error(
              `Assertion failed in [${entry.breadcrumbs}] -> "${title}": ${err.message}\nResponse (${response.status}): ${responseText}`,
            );
          }
        },
        response: {
          code: response.status,
          status: response.statusText,
          headers: { get: headerLookup },
          json: () => JSON.parse(responseText),
          text: () => responseText,
          to: {
            have: {
              status(expectedCode) {
                if (response.status !== expectedCode) {
                  throw new Error(
                    `Expected HTTP ${expectedCode}, got ${response.status} (${responseText})`,
                  );
                }
              },
            },
          },
        },
      };

      for (const code of uniqueTestScripts) {
        if (code.trim().length > 0) {
          new Function('pm', code)(pm);
        }
      }

      process.stdout.write(
        `PASS [${req.method} ${response.status}] ${entry.breadcrumbs} (${testResults.length} assertions)\n`,
      );
    }

    process.stdout.write(
      `\nVERIFICATION COMPLETE: ${totalRequests}/${totalRequests} requests passed, ${totalAssertions}/${totalAssertions} assertions green.\n`,
    );
  } finally {
    await app.close();
  }
}

await verifyCollection();
