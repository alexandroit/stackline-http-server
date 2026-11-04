const test = require('tap').test;
const path = require('path');
const fs = require('fs');
const request = require('request').defaults({pool: false});
const httpServer = require('../lib/http-server');
const promisify = require('util').promisify;

const requestAsync = promisify(request);
const fsReadFile = promisify(fs.readFile);

// Prevent errors from being swallowed
process.on('uncaughtException', console.error);

const root = path.join(__dirname, 'fixtures', 'root');

// Tests are grouped into those which can run together. The groups are given
// an ephemeral loopback port to run on and live inside a Promise. Tests are done when all
// Promise test groups complete.
test('http-server main', (t) => {
  Promise.all([
    new Promise((resolve) => {
      const server = httpServer.createServer({
        root,
        robots: true,
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Credentials': 'true'
        },
        cors: true,
        corsHeaders: 'X-Test',
        ext: true,
        brotli: true,
        gzip: true
      });
      server.listen(0, '127.0.0.1', async () => {
        const baseUrl = `http://127.0.0.1:${server.server.address().port}`;
        try {

          // Since none of these depend on anything not already declared, they
          // can run on the event loop at their own leisure
          await Promise.all([
            // request file from root
            requestAsync(`${baseUrl}/file`).then(async (res) => {
              // files should be served from the root
              t.equal(res.statusCode, 200);

              const fileData = await fsReadFile(path.join(root, 'file'), 'utf8');
              t.equal(res.body.trim(), fileData.trim(), 'root file content matches');
            }).catch(err => t.fail(err.toString())),

            // Request non-existent file
            requestAsync(`${baseUrl}/404`).then(res => {
              t.ok(res);
              t.equal(res.statusCode, 404);
            }).catch(err => t.fail(err.toString())),

            // Request root
            requestAsync(`${baseUrl}/`).then(res => {
              t.ok(res);
              t.equal(res.statusCode, 200);
              t.match(res.body, './file');
              t.match(res.body, './canYouSeeMe');

              // Custom headers
              t.equal(res.headers['access-control-allow-origin'], '*');
              t.equal(res.headers['access-control-allow-credentials'], 'true');
            }).catch(err => t.fail(err.toString())),

            // Get robots
            requestAsync(`${baseUrl}/robots.txt`).then(res => {
              t.equal(res.statusCode, 200);
            }).catch(err => t.fail(err.toString())),

            // CORS time
            requestAsync({
              uri: baseUrl,
              method: 'OPTIONS',
              headers: {
                'Access-Control-Request-Method': 'GET',
                Origin: 'http://example.com',
                'Access-Control-Request-Headers': 'Foobar'
              }
            }).then(res => {
              t.equal(res.statusCode, 204);
              t.ok(
                res.headers['access-control-allow-headers']
                  .split(/\s*,\s*/g)
                  .indexOf('X-Test') >= 0, 204);
            }).catch(err => t.fail(err.toString())),

            t.test(
              "Regression: don't crash on control characters in query strings",
              {},
              (t) => {
                requestAsync({
                  uri: encodeURI(`${baseUrl}/file?\x0cfoo`),
                }).then(res => {
                  t.equal(res.statusCode, 200);
                }).catch(err => t.fail(err.toString()))
                  .finally(() => t.end());
              }
            ),

            // Light compression testing. Heavier compression tests exist in
            // compression.test.js
            requestAsync({
              uri: `${baseUrl}/compression/`,
              headers: {
                'accept-encoding': 'gzip'
              }
            }).then(res => {
              t.equal(res.statusCode, 200);
              t.equal(res.headers['content-encoding'], 'gzip');
            }).catch(err => t.fail(err.toString())),

            requestAsync({
              uri: `${baseUrl}/compression/`,
              headers: {
                'accept-encoding': 'gzip, br'
              }
            }).then(res => {
              t.equal(res.statusCode, 200);
              t.equal(res.headers['content-encoding'], 'br');
            }).catch(err => t.fail(err.toString())),

            requestAsync(`${baseUrl}/htmlButNot`).then(res => {
              t.equal(res.statusCode, 200);
              t.match(res.headers['content-type'], /^text\/html/);
            }).catch(err => t.fail(err.toString()))
          ]);

          // Another server proxies requests to the source server
          const proxyServer = httpServer.createServer({
            proxy: baseUrl,
            root: path.join(__dirname, 'fixtures')
          });

          await new Promise((resolve) => {
            proxyServer.listen(0, '127.0.0.1', async () => {
              const proxyUrl = `http://127.0.0.1:${proxyServer.server.address().port}`;
              try {
                // Serve files from proxy root
                await requestAsync(`${proxyUrl}/root/file`).then(async (res) => {
                  t.ok(res);
                  t.equal(res.statusCode, 200);

                  // File content matches
                  const fileData = await fsReadFile(path.join(root, 'file'), 'utf8');
                  t.equal(res.body.trim(), fileData.trim(), 'proxied root file content matches');
                }).catch(err => t.fail(err.toString()));

                // Proxy fallback
                await requestAsync(`${proxyUrl}/file`).then(async (res) => {
                  t.ok(res);
                  t.equal(res.statusCode, 200);

                  // File content matches
                  const fileData = await fsReadFile(path.join(root, 'file'), 'utf8');
                  t.equal(res.body.trim(), fileData.trim(), 'proxy fallback root file content matches');
                }).catch(err => t.fail(err.toString()));
              } catch (err) {
                t.fail(err.toString());
              } finally {
                proxyServer.close();
                resolve();
              }
            });
          });

        } catch (err) {
          t.fail(err.toString());
        } finally {
          server.close();
          resolve();
        }
      });
    }),
    new Promise((resolve) => {
      const server = httpServer.createServer({
        root,
        username: 'correct_username',
        password: 'correct_password'
      });

      server.listen(0, '127.0.0.1', async () => {
        const authUrl = `http://127.0.0.1:${server.server.address().port}`;
        try {
          await Promise.all([
            // Bad request with no auth
            requestAsync(`${authUrl}/file`).then((res) => {
              t.equal(res.statusCode, 401);
              t.equal(res.body, 'Access denied', 'Bad auth returns expected body');
            }).catch(err => t.fail(err.toString())),

            // bad user
            requestAsync(`${authUrl}/file`, {
              auth: {
                user: 'wrong_username',
                pass: 'correct_password'
              }
            }).then((res) => {
              t.equal(res.statusCode, 401);
              t.equal(res.body, 'Access denied', 'Bad auth returns expected body');
            }).catch(err => t.fail(err.toString())),

            // bad password
            requestAsync(`${authUrl}/file`, {
              auth: {
                user: 'correct_username',
                pass: 'wrong_password'
              }
            }).then((res) => {
              t.equal(res.statusCode, 401);
              t.equal(res.body, 'Access denied', 'Bad auth returns expected body');
            }).catch(err => t.fail(err.toString())),

            // nonexistant file, and bad auth
            requestAsync(`${authUrl}/404`, {
              auth: {
                user: 'correct_username',
                pass: 'wrong_password'
              }
            }).then((res) => {
              t.equal(res.statusCode, 401);
              t.equal(res.body, 'Access denied', 'Bad auth returns expected body');
            }).catch(err => t.fail(err.toString())),

            // good path, good auth
            requestAsync(`${authUrl}/file`, {
              auth: {
                user: 'correct_username',
                pass: 'correct_password'
              }
            }).then(async (res) => {
              t.equal(res.statusCode, 200);
              const fileData = await fsReadFile(path.join(root, 'file'), 'utf8');
              t.equal(res.body.trim(), fileData.trim(), 'auth-protected file with good auth has expected file content');
            }).catch(err => t.fail(err.toString())),
          ]);
        } catch (err) {
          t.fail(err.toString());
        } finally {
          server.close();
          resolve();
        }
      });
    }),

    new Promise((resolve) => {
      const server = httpServer.createServer({
        root,
        username: 'correct_username',
        password: 123456
      });

      server.listen(0, '127.0.0.1', async () => {
        const numericAuthUrl = `http://127.0.0.1:${server.server.address().port}`;
        try {
          await Promise.all([
            // regression test
            requestAsync(`${numericAuthUrl}/file`).then(res => {
              t.equal(res.statusCode, 401);
              t.equal(res.body, 'Access denied', 'Bad auth returns expected body');
            }).catch(err => t.fail(err.toString())),

            // regression test, bad username
            requestAsync(`${numericAuthUrl}/file`, {
              auth: {
                user: 'wrong_username',
                pass: '123456'
              }
            }).then(res => {
              t.equal(res.statusCode, 401);
              t.equal(res.body, 'Access denied', 'Bad auth returns expected body');
            }).catch(err => t.fail(err.toString())),

            // regression test, correct auth, even though the password is a
            // different type.
            requestAsync(`${numericAuthUrl}/file`, {
              auth: {
                user: 'correct_username',
                pass: '123456'
              }
            }).then(async (res) => {
              t.equal(res.statusCode, 200);
              const fileData = await fsReadFile(path.join(root, 'file'), 'utf8');
              t.equal(res.body.trim(), fileData.trim(), 'numeric auth with good auth has expected file content');
            }).catch(err => t.fail(err.toString()))
          ]);
        } catch (err) {
          t.fail(err.toString());
        } finally {
          server.close();
          resolve();
        }
      });
    }),
  ]).then(() => t.end())
    .catch(err => {
      t.fail(err.toString());
      t.end();
  });
});
