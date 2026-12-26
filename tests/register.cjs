// Permite a node:test ejecutar el código del servidor en TypeScript con el alias "@/".
// ts-node (y no un transpilador más rápido) porque TypeORM necesita emitDecoratorMetadata.
const Module = require('node:module');
const path = require('node:path');

require('ts-node').register({
  transpileOnly: true,
  compilerOptions: { module: 'commonjs', moduleResolution: 'node', jsx: 'react-jsx' },
});

const originalResolve = Module._resolveFilename;
Module._resolveFilename = function resolve(request, ...rest) {
  const target = request.startsWith('@/') ? path.join(__dirname, '..', 'src', request.slice(2)) : request;
  return originalResolve.call(this, target, ...rest);
};

process.env.JWT_SECRET = 'secreto-solo-para-tests';
